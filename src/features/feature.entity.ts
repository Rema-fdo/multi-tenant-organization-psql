import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { randomUUID } from 'node:crypto';
import { EntityStatus } from '../common/enums/status.enum';
import { Organization } from '../organizations/organization.entity';

// A capability an organization can enable. Two kinds live in this table:
//
//   * Global / predefined (organizationId IS NULL): Dashboard, Attendance,
//     Payroll, ... These are fixed seed data, visible to every organization and
//     immutable through the API — orgs only choose which to enable.
//
//   * Custom (organizationId set): created at runtime by an organization's admin
//     for their own organization only (e.g. example -> "Culturals"). They are
//     visible only to the owning organization and can be created, edited and
//     deleted by that org's admin.
//
// `code` is unique among global features, and unique per organization among
// custom features (two orgs may each have their own "culturals"). Those two
// rules are enforced by the partial unique indexes below.
@Entity({ name: 'features' })
@Index('uq_features_global_code', ['code'], {
  unique: true,
  where: '"organizationId" IS NULL',
})
@Index('uq_features_org_code', ['organizationId', 'code'], {
  unique: true,
  where: '"organizationId" IS NOT NULL',
})
export class Feature {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  // Stable machine key, e.g. "dashboard". Immutable once created.
  @Column()
  code!: string;

  @Column({ default: '' })
  description!: string;

  // NULL for global/predefined features; set to the owning organization for a
  // custom feature. Drives per-org visibility.
  @Column('uuid', { nullable: true })
  organizationId!: string | null;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'organizationId' })
  organization!: Organization | null;

  @Column({ type: 'varchar', default: EntityStatus.Active })
  status!: EntityStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
