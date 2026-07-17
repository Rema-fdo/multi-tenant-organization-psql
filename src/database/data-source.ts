import 'reflect-metadata';
// Optionally load a local .env when running CLI scripts (seed / migrations).
// dotenv ships transitively with @nestjs/config; ignore if unavailable.
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('dotenv').config();
} catch {
  /* no-op */
}
import { DataSource } from 'typeorm';
import configuration from '../config/configuration';
import { Organization } from '../organizations/organization.entity';
import { User } from '../users/user.entity';
import { RoleEntity } from '../roles/role.entity';
import { Feature } from '../features/feature.entity';
import { OrganizationFeature } from '../features/organization-feature.entity';
import { Otp } from '../otp/otp.entity';
import { RefreshToken } from '../auth/refresh-token.entity';
import { AuditLog } from '../audit/audit-log.entity';

const cfg = configuration();

// Used by the TypeORM CLI (migrations) and the seed script. The running app
// builds its own connection in DatabaseModule.
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: cfg.database.url,
  ssl: cfg.database.ssl ? { rejectUnauthorized: false } : false,
  entities: [
    Organization,
    User,
    RoleEntity,
    Feature,
    OrganizationFeature,
    Otp,
    RefreshToken,
    AuditLog,
  ],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
});

export default AppDataSource;
