import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Role } from '../common/enums/role.enum';
import { EntityStatus } from '../common/enums/status.enum';
import { Organization } from '../organizations/organization.entity';
import { RoleEntity } from '../roles/role.entity';

// Persisted accounts: org admins and end users, plus the seeded Super Admin
// row. `passwordHash` is nullable because an admin created by a super admin has
// no password until they complete the OTP + set-password flow.
@Entity({ name: 'users' })
export class User {
  @PrimaryColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  email!: string;

  @Column({ default: '' })
  firstName!: string;

  @Column({ default: '' })
  lastName!: string;

  @Column({ type: 'varchar', nullable: true })
  phone!: string | null;

  // Null until the account sets a password (admin OTP onboarding).
  @Column({ type: 'varchar', nullable: true })
  passwordHash!: string | null;

  // Denormalised role code (matches roles.code), kept for fast, join-free
  // authorization in the JWT and guards. Always mirrors `roleId`.
  @Column({ type: 'varchar' })
  role!: Role;

  // FK into the normalised roles table. Set from the role code on creation.
  @Column({ type: 'uuid', nullable: true })
  roleId!: string | null;

  @ManyToOne(() => RoleEntity, { nullable: true })
  @JoinColumn({ name: 'roleId' })
  roleRef!: RoleEntity | null;

  // Super Admin is not scoped to a tenant, so this is nullable for that row.
  @Column({ type: 'uuid', nullable: true })
  organizationId!: string | null;

  // ON DELETE CASCADE preserved from the original schema. Organizations are
  // soft-deleted through the API, but a hard delete still cleans up cleanly.
  @ManyToOne(() => Organization, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'organizationId' })
  organization!: Organization | null;

  @Column({ type: 'varchar', default: EntityStatus.Active })
  status!: EntityStatus;

  @Column({ default: false })
  emailVerified!: boolean;

  @Column({ default: false })
  otpVerified!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt!: Date | null;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
