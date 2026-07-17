import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { randomUUID } from 'node:crypto';
import { EntityStatus } from '../common/enums/status.enum';

// A tenant. Each organization owns one email domain: end users are mapped to
// their organization automatically from the domain of the email they sign up
// with, so no organization needs to be picked manually.
//
// `slug` is retained (derived from the name) for backwards compatibility with
// the original slug-based sign-up path; `code` and `domain` are the new
// first-class identifiers required by the multi-tenant spec.
@Entity({ name: 'organizations' })
export class Organization {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  // Short human code, e.g. "example". Stored uppercased, unique.
  @Index({ unique: true })
  @Column()
  code!: string;

  // Email domain, e.g. "example.in". Stored lowercased, unique. Drives sign-up
  // organization resolution.
  @Index({ unique: true })
  @Column()
  domain!: string;

  @Index({ unique: true })
  @Column()
  slug!: string;

  @Column({ type: 'varchar', default: EntityStatus.Active })
  status!: EntityStatus;

  // Id of the super admin who created the org (or 'super-admin' for the
  // config-based operator). Free-form so it works with both.
  @Column({ type: 'varchar', nullable: true })
  createdBy!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  // Soft delete: TypeORM automatically excludes rows with a non-null
  // deletedAt from normal queries.
  @DeleteDateColumn({ nullable: true })
  deletedAt!: Date | null;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
