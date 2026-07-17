-- =====================================================================
-- Feature Management API (PostgreSQL / TypeORM) — sample data
-- =====================================================================
-- This matches the CURRENT multi-tenant entities:
--   roles, organizations, users, features, organization_features
-- (The old single "feature_flags" table has been removed.)
-- Roles are normalised into their own table; users.roleId maps to it, and
-- users.role keeps the role code as a fast, join-free cache for authorization.
--
-- Column names are quoted camelCase to match what TypeORM creates.
--
-- Prerequisites
--   The tables already exist if you have either:
--     * started the API once with synchronize on (NODE_ENV != production), or
--     * run `npm run migration:run`.
--   `npm run seed` already inserts the 8 fixed features + the Super Admin row.
--   Running this file on top of the seed is safe: the feature INSERT uses
--   ON CONFLICT DO NOTHING, and the org/user ids are fixed UUIDs.
--
-- Passwords
--   Every pre-set password below is:  Password123!
--   (bcrypt hash: $2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2)
--
-- OTP
--   In dev the OTP is fixed to 1234 (OTP_MASTER_CODE). The "pending" admin
--   below (grace@example.in) has no password yet — onboard them via the API:
--     POST /api/otp/verify  { email, purpose: "admin_onboarding", otp: "1234" }
--     POST /api/auth/set-password { email, password: "...", purpose: "admin_onboarding" }
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0) Roles  (fixed catalogue — same 3 that `npm run seed` inserts)
--    Users map to one of these via users.roleId.
-- ---------------------------------------------------------------------
INSERT INTO roles ("id", "code", "name", "description")
VALUES
  ('1a000000-0000-0000-0000-000000000001', 'super_admin', 'Super Admin',         'Platform operator'),
  ('1a000000-0000-0000-0000-000000000002', 'org_admin',   'Organization Admin',  'Manages one organization'),
  ('1a000000-0000-0000-0000-000000000003', 'end_user',    'End User',            'Organization member')
ON CONFLICT ("code") DO NOTHING;


-- ---------------------------------------------------------------------
-- 1) Organizations  (domain drives sign-up mapping, e.g. *@example.in -> example)
-- ---------------------------------------------------------------------
INSERT INTO organizations ("id", "name", "code", "domain", "slug", "status", "createdBy")
VALUES
  ('11111111-1111-1111-1111-111111111111', 'example',  'example',  'example.in',  'example',  'active', 'super-admin'),
  ('22222222-2222-2222-2222-222222222222', 'Acme',   'ACME',   'acme.com',  'acme',   'active', 'super-admin')
ON CONFLICT ("id") DO NOTHING;


-- ---------------------------------------------------------------------
-- 2a) Global features  (the fixed catalogue — same 8 that `npm run seed`
--     inserts). "organizationId" IS NULL means "visible to every org".
--     Nobody creates/edits these at runtime; admins only enable/disable them.
-- ---------------------------------------------------------------------
INSERT INTO features ("id", "name", "code", "description", "organizationId", "status")
VALUES
  ('f0000001-0000-0000-0000-000000000001', 'Dashboard',           'dashboard',           'Landing dashboard and widgets', NULL, 'active'),
  ('f0000002-0000-0000-0000-000000000002', 'Attendance',          'attendance',          'Attendance tracking',           NULL, 'active'),
  ('f0000003-0000-0000-0000-000000000003', 'Payroll',             'payroll',             'Payroll processing',            NULL, 'active'),
  ('f0000004-0000-0000-0000-000000000004', 'Leave',               'leave',               'Leave management',              NULL, 'active'),
  ('f0000005-0000-0000-0000-000000000005', 'Reports',             'reports',             'Reporting and analytics',       NULL, 'active'),
  ('f0000006-0000-0000-0000-000000000006', 'Employee Management', 'employee_management', 'Manage employee records',       NULL, 'active'),
  ('f0000007-0000-0000-0000-000000000007', 'Notification',        'notification',        'Notifications and alerts',      NULL, 'active'),
  ('f0000008-0000-0000-0000-000000000008', 'Settings',            'settings',            'Organization settings',         NULL, 'active')
ON CONFLICT ("code") WHERE "organizationId" IS NULL DO NOTHING;


-- ---------------------------------------------------------------------
-- 2b) Custom features  (org-scoped; created at runtime by an org admin).
--     "organizationId" is set, so the feature is visible ONLY to that org.
--     Example: example has a "Culturals" feature that Acme never sees.
-- ---------------------------------------------------------------------
INSERT INTO features ("id", "name", "code", "description", "organizationId", "status")
VALUES
  ('fc000001-0000-0000-0000-000000000001', 'Culturals', 'culturals', 'Cultural events and activities',
   '11111111-1111-1111-1111-111111111111', 'active')  -- example only
ON CONFLICT ("organizationId", "code") WHERE "organizationId" IS NOT NULL DO NOTHING;


-- ---------------------------------------------------------------------
-- 3) Users  (org admins + end users). Super Admin is created by `npm run seed`.
--    Password for all = Password123!  except grace@example.in (pending onboarding).
-- ---------------------------------------------------------------------
INSERT INTO users
  ("id", "email", "firstName", "lastName", "phone", "passwordHash", "role", "roleId", "organizationId", "status", "emailVerified", "otpVerified")
VALUES
  -- example admin (fully onboarded, can log in)
  ('a1111111-1111-1111-1111-111111111111', 'rema@example.in',  'Rema',  'K',  NULL,
   '$2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2', 'org_admin', '1a000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'active', TRUE, TRUE),

  -- example admin (JUST created by super admin: no password yet -> onboard via OTP 1234)
  ('a1111111-1111-1111-1111-111111111112', 'grace@example.in', 'Grace', 'M',  NULL,
   NULL, 'org_admin', '1a000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'active', FALSE, FALSE),

  -- example end users
  ('a1111111-1111-1111-1111-111111111121', 'john@example.in',  'John',  'D',  NULL,
   '$2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2', 'end_user', '1a000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'active', TRUE, FALSE),
  ('a1111111-1111-1111-1111-111111111122', 'mary@example.in',  'Mary',  'S',  NULL,
   '$2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2', 'end_user', '1a000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'inactive', TRUE, FALSE),

  -- Acme admin + end user
  ('a2222222-2222-2222-2222-222222222211', 'admin@acme.com', 'Alan',  'C',  NULL,
   '$2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2', 'org_admin', '1a000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'active', TRUE, TRUE),
  ('a2222222-2222-2222-2222-222222222221', 'user@acme.com',  'Uma',   'P',  NULL,
   '$2a$10$t4kSdFnP/xcAMjIwzKCEvezTds6wGNAfxNiR9nf8u7kFbkZ3zOOw2', 'end_user', '1a000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'active', TRUE, FALSE)
ON CONFLICT ("id") DO NOTHING;


-- ---------------------------------------------------------------------
-- 4) Organization features  (which fixed features each org has enabled)
--    example: dashboard + attendance + leave ON; payroll present but OFF.
--    Acme:  dashboard + reports ON.
-- ---------------------------------------------------------------------
INSERT INTO organization_features ("id", "organizationId", "featureId", "enabled")
VALUES
  -- example
  ('0f000001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'f0000001-0000-0000-0000-000000000001', TRUE),  -- dashboard
  ('0f000001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'f0000002-0000-0000-0000-000000000002', TRUE),  -- attendance
  ('0f000001-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'f0000004-0000-0000-0000-000000000004', TRUE),  -- leave
  ('0f000001-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'f0000003-0000-0000-0000-000000000003', FALSE), -- payroll (off)
  ('0f0000c1-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'fc000001-0000-0000-0000-000000000001', TRUE),  -- culturals (custom, example only)
  -- Acme
  ('0f000002-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'f0000001-0000-0000-0000-000000000001', TRUE),  -- dashboard
  ('0f000002-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'f0000005-0000-0000-0000-000000000005', TRUE)   -- reports
ON CONFLICT ("organizationId", "featureId") DO NOTHING;


-- =====================================================================
-- Handy queries
-- =====================================================================
-- All organizations
-- SELECT "name", "code", "domain", "slug", "status" FROM organizations ORDER BY "name";

-- All roles
-- SELECT "code", "name", "description" FROM roles ORDER BY "name";

-- Users with their role (from the roles table) + organization + status
-- SELECT u."email", r."name" AS role, u."status", o."name" AS organization
--   FROM users u
--   JOIN roles r ON r."id" = u."roleId"
--   JOIN organizations o ON o."id" = u."organizationId"
--  ORDER BY o."name", u."email";

-- Enabled features for one org (by domain) — what the end-user screen shows
-- SELECT f."code", f."name", of."enabled"
--   FROM organization_features of
--   JOIN features f ON f."id" = of."featureId"
--   JOIN organizations o ON o."id" = of."organizationId"
--  WHERE o."domain" = 'example.in'
--  ORDER BY f."name";

-- Is a specific feature enabled for an org? (end-user "check" resolves to this)
-- SELECT COALESCE((
--   SELECT of."enabled"
--     FROM organization_features of
--     JOIN features f ON f."id" = of."featureId"
--     JOIN organizations o ON o."id" = of."organizationId"
--    WHERE o."domain" = 'example.in' AND f."code" = 'payroll'
-- ), FALSE) AS enabled;
