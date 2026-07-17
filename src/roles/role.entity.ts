import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Role } from '../common/enums/role.enum';

// The set of roles, normalised into their own table. Users reference a row here
// via `users.roleId`. The role's machine `code` matches the Role enum, which is
// also cached denormalised on `users.role` for fast, join-free authorization
// (JWT / guards). This table is fixed, seeded data — like features, nothing
// creates or edits roles at runtime.
@Entity({ name: 'roles' })
export class RoleEntity {
  @PrimaryColumn('uuid')
  id!: string;

  // Machine key, e.g. "org_admin". Unique and immutable. Mirrors the Role enum.
  @Index({ unique: true })
  @Column({ type: 'varchar' })
  code!: Role;

  // Human-friendly label, e.g. "Organization Admin".
  @Column()
  name!: string;

  @Column({ default: '' })
  description!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
