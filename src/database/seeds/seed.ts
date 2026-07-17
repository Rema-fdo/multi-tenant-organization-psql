import 'reflect-metadata';
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('dotenv').config();
} catch {
  /* no-op */
}
import * as bcrypt from 'bcryptjs';
import { IsNull } from 'typeorm';
import AppDataSource from '../data-source';
import configuration from '../../config/configuration';
import { Feature } from '../../features/feature.entity';
import { User } from '../../users/user.entity';
import { RoleEntity } from '../../roles/role.entity';
import { Role } from '../../common/enums/role.enum';
import { EntityStatus } from '../../common/enums/status.enum';

// The fixed, predefined feature catalogue. Admins choose which of these to
// enable per organization; nobody creates or edits them at runtime.
const FEATURES: Array<{ name: string; code: string; description: string }> = [
  { name: 'Dashboard', code: 'dashboard', description: 'Landing dashboard and widgets' },
  { name: 'Attendance', code: 'attendance', description: 'Attendance tracking' },
  { name: 'Payroll', code: 'payroll', description: 'Payroll processing' },
  { name: 'Leave', code: 'leave', description: 'Leave management' },
  { name: 'Reports', code: 'reports', description: 'Reporting and analytics' },
  {
    name: 'Employee Management',
    code: 'employee_management',
    description: 'Manage employee records',
  },
  { name: 'Notification', code: 'notification', description: 'Notifications and alerts' },
  { name: 'Settings', code: 'settings', description: 'Organization settings' },
];

// The fixed set of roles, normalised into their own table. Users map to a row
// here; nobody creates or edits roles at runtime. The ids are fixed so the
// migration, this seed, and sample-data.sql all reference the same role rows.
const ROLES: Array<{ id: string; code: Role; name: string; description: string }> = [
  { id: '1a000000-0000-0000-0000-000000000001', code: Role.SuperAdmin, name: 'Super Admin', description: 'Platform operator' },
  { id: '1a000000-0000-0000-0000-000000000002', code: Role.OrgAdmin, name: 'Organization Admin', description: 'Manages one organization' },
  { id: '1a000000-0000-0000-0000-000000000003', code: Role.EndUser, name: 'End User', description: 'Organization member' },
];

async function run(): Promise<void> {
  const cfg = configuration();
  await AppDataSource.initialize();
  // eslint-disable-next-line no-console
  console.log('Connected. Seeding...');

  const roleRepo = AppDataSource.getRepository(RoleEntity);
  let createdRoles = 0;
  for (const r of ROLES) {
    const existing = await roleRepo.findOne({ where: { code: r.code } });
    if (!existing) {
      await roleRepo.save(roleRepo.create(r));
      createdRoles += 1;
    }
  }
  // eslint-disable-next-line no-console
  console.log(`Roles: ${createdRoles} created, ${ROLES.length - createdRoles} already present.`);

  const featureRepo = AppDataSource.getRepository(Feature);
  let createdFeatures = 0;
  for (const f of FEATURES) {
    // Global features only (organizationId IS NULL); custom features are created
    // at runtime by org admins and are never seeded.
    const existing = await featureRepo.findOne({
      where: { code: f.code, organizationId: IsNull() },
    });
    if (!existing) {
      await featureRepo.save(
        featureRepo.create({
          ...f,
          organizationId: null,
          status: EntityStatus.Active,
        }),
      );
      createdFeatures += 1;
    }
  }
  // eslint-disable-next-line no-console
  console.log(`Features: ${createdFeatures} created, ${FEATURES.length - createdFeatures} already present.`);

  const userRepo = AppDataSource.getRepository(User);
  const email = cfg.superAdmin.email.toLowerCase();
  const existingSuperAdmin = await userRepo.findOne({ where: { email } });
  if (!existingSuperAdmin) {
    const passwordHash = await bcrypt.hash(cfg.superAdmin.password, 10);
    const superAdminRole = await roleRepo.findOne({
      where: { code: Role.SuperAdmin },
    });
    await userRepo.save(
      userRepo.create({
        email,
        firstName: 'Super',
        lastName: 'Admin',
        passwordHash,
        role: Role.SuperAdmin,
        roleId: superAdminRole?.id ?? null,
        organizationId: null,
        status: EntityStatus.Active,
        emailVerified: true,
        otpVerified: true,
      }),
    );
    // eslint-disable-next-line no-console
    console.log(`Super Admin created: ${email}`);
  } else {
    // eslint-disable-next-line no-console
    console.log(`Super Admin already exists: ${email}`);
  }

  await AppDataSource.destroy();
}

run()
  .then(() => {
    // eslint-disable-next-line no-console
    console.log('Seed complete.');
    process.exit(0);
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Seed failed:', err);
    process.exit(1);
  });
