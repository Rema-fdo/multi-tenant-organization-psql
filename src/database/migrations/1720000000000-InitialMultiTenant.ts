import { MigrationInterface, QueryRunner } from 'typeorm';

// Representative migration for production deployments (where DatabaseModule runs
// with synchronize: false). It is written idempotently (IF NOT EXISTS) so it can
// also be applied safely on top of a database that was first created by
// TypeORM's dev-time synchronize.
//
// It (a) creates the new tables introduced by the multi-tenant feature model
// and (b) extends the existing organizations / users tables with the new
// columns. Base tables organizations, users and feature_flags predate this
// change and are created with IF NOT EXISTS for fresh databases.
export class InitialMultiTenant1720000000000 implements MigrationInterface {
  name = 'InitialMultiTenant1720000000000';

  public async up(q: QueryRunner): Promise<void> {
    // --- Base tables (fresh DB) ---------------------------------------------
    await q.query(`
      CREATE TABLE IF NOT EXISTS "organizations" (
        "id" uuid PRIMARY KEY,
        "name" varchar NOT NULL,
        "code" varchar NOT NULL,
        "domain" varchar NOT NULL,
        "slug" varchar NOT NULL,
        "status" varchar NOT NULL DEFAULT 'active',
        "createdBy" varchar,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP
      );
    `);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid PRIMARY KEY,
        "email" varchar NOT NULL,
        "firstName" varchar NOT NULL DEFAULT '',
        "lastName" varchar NOT NULL DEFAULT '',
        "phone" varchar,
        "passwordHash" varchar,
        "role" varchar NOT NULL,
        "organizationId" uuid,
        "status" varchar NOT NULL DEFAULT 'active',
        "emailVerified" boolean NOT NULL DEFAULT false,
        "otpVerified" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP
      );
    `);

    // --- Extend existing tables (DB first built by synchronize) -------------
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "code" varchar;`);
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "domain" varchar;`);
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "status" varchar NOT NULL DEFAULT 'active';`);
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "createdBy" varchar;`);
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP NOT NULL DEFAULT now();`);
    await q.query(`ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP;`);

    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "firstName" varchar NOT NULL DEFAULT '';`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lastName" varchar NOT NULL DEFAULT '';`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" varchar;`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "status" varchar NOT NULL DEFAULT 'active';`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailVerified" boolean NOT NULL DEFAULT false;`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "otpVerified" boolean NOT NULL DEFAULT false;`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP NOT NULL DEFAULT now();`);
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP;`);
    // passwordHash must allow NULL for OTP-onboarded admins.
    await q.query(`ALTER TABLE "users" ALTER COLUMN "passwordHash" DROP NOT NULL;`);
    await q.query(`ALTER TABLE "users" ALTER COLUMN "organizationId" DROP NOT NULL;`);

    // --- Roles (normalised) -------------------------------------------------
    // The fixed set of roles lives in its own table; users reference a row here
    // via "roleId". The role "code" mirrors the denormalised "users.role" cache
    // that guards/JWT read for join-free authorization.
    await q.query(`
      CREATE TABLE IF NOT EXISTS "roles" (
        "id" uuid PRIMARY KEY,
        "code" varchar NOT NULL,
        "name" varchar NOT NULL,
        "description" varchar NOT NULL DEFAULT '',
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      );
    `);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_roles_code" ON "roles" ("code");`);

    // Seed the fixed roles so the FK can be backfilled here, independently of the
    // application seed script. Idempotent: existing codes are left untouched.
    // Fixed ids keep this seed, the app seed script, and sample-data.sql all
    // referring to the same role rows regardless of which runs first.
    await q.query(`
      INSERT INTO "roles" ("id", "code", "name", "description")
      VALUES
        ('1a000000-0000-0000-0000-000000000001', 'super_admin', 'Super Admin', 'Platform operator'),
        ('1a000000-0000-0000-0000-000000000002', 'org_admin', 'Organization Admin', 'Manages one organization'),
        ('1a000000-0000-0000-0000-000000000003', 'end_user', 'End User', 'Organization member')
      ON CONFLICT ("code") DO NOTHING;
    `);

    // Add the FK column to users and backfill from the existing role code cache.
    await q.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "roleId" uuid;`);
    await q.query(`
      UPDATE "users" u
      SET "roleId" = r."id"
      FROM "roles" r
      WHERE r."code" = u."role" AND u."roleId" IS NULL;
    `);
    // Add the FK constraint once (Postgres has no ADD CONSTRAINT IF NOT EXISTS).
    await q.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_users_role'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "fk_users_role"
            FOREIGN KEY ("roleId") REFERENCES "roles"("id");
        END IF;
      END
      $$;
    `);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_users_role" ON "users" ("roleId");`);

    // --- New tables ---------------------------------------------------------
    await q.query(`
      CREATE TABLE IF NOT EXISTS "features" (
        "id" uuid PRIMARY KEY,
        "name" varchar NOT NULL,
        "code" varchar NOT NULL,
        "description" varchar NOT NULL DEFAULT '',
        "organizationId" uuid,
        "status" varchar NOT NULL DEFAULT 'active',
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "fk_features_org" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE
      );
    `);
    // Custom (org-scoped) features live in the same table with a non-null
    // "organizationId"; global features leave it null. On a DB first built by
    // synchronize the column may be missing, so add it idempotently.
    await q.query(`ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "organizationId" uuid;`);
    await q.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_features_org'
        ) THEN
          ALTER TABLE "features"
            ADD CONSTRAINT "fk_features_org"
            FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE;
        END IF;
      END
      $$;
    `);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "organization_features" (
        "id" uuid PRIMARY KEY,
        "organizationId" uuid NOT NULL,
        "featureId" uuid NOT NULL,
        "enabled" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "fk_orgfeat_org" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_orgfeat_feature" FOREIGN KEY ("featureId") REFERENCES "features"("id") ON DELETE CASCADE
      );
    `);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "otps" (
        "id" uuid PRIMARY KEY,
        "email" varchar NOT NULL,
        "purpose" varchar NOT NULL,
        "codeHash" varchar NOT NULL,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "verified" boolean NOT NULL DEFAULT false,
        "verifiedAt" TIMESTAMPTZ,
        "attempts" integer NOT NULL DEFAULT 0,
        "sendCount" integer NOT NULL DEFAULT 0,
        "windowStartedAt" TIMESTAMPTZ NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
      );
    `);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" uuid PRIMARY KEY,
        "userId" uuid NOT NULL,
        "tokenHash" varchar NOT NULL,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "revoked" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "fk_refresh_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      );
    `);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid PRIMARY KEY,
        "actorId" varchar,
        "actorRole" varchar,
        "action" varchar NOT NULL,
        "targetType" varchar,
        "targetId" varchar,
        "metadata" jsonb,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now()
      );
    `);

    // --- Indexes / unique constraints ---------------------------------------
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_org_code" ON "organizations" ("code");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_org_domain" ON "organizations" ("domain");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_org_slug" ON "organizations" ("slug");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_users_email" ON "users" ("email");`);
    // Global feature codes are unique among themselves; custom feature codes are
    // unique per owning organization (two orgs may each define "culturals").
    // Replaces the older single unique index on "code".
    await q.query(`DROP INDEX IF EXISTS "uq_features_code";`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_features_global_code" ON "features" ("code") WHERE "organizationId" IS NULL;`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_features_org_code" ON "features" ("organizationId", "code") WHERE "organizationId" IS NOT NULL;`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_orgfeat_org_feature" ON "organization_features" ("organizationId", "featureId");`);
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_otp_email_purpose" ON "otps" ("email", "purpose");`);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_refresh_user" ON "refresh_tokens" ("userId");`);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_audit_actor" ON "audit_logs" ("actorId");`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "audit_logs";`);
    await q.query(`DROP TABLE IF EXISTS "refresh_tokens";`);
    await q.query(`DROP TABLE IF EXISTS "otps";`);
    await q.query(`DROP TABLE IF EXISTS "organization_features";`);
    await q.query(`DROP TABLE IF EXISTS "features";`);
    // Drop the users -> roles FK and the roles table. The "roleId" column itself
    // is left in place (like the other added columns below) to avoid destroying
    // data on the shared base users table.
    await q.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "fk_users_role";`);
    await q.query(`DROP INDEX IF EXISTS "idx_users_role";`);
    await q.query(`DROP TABLE IF EXISTS "roles";`);
    // The added columns on organizations/users are intentionally left in place
    // on down-migration to avoid destroying data on shared base tables.
  }
}
