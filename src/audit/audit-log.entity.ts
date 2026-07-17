import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { randomUUID } from 'node:crypto';

// Append-only record of security-relevant actions (org created, admin created,
// features enabled, user activated/deactivated, password set, ...). Actor and
// target are stored as free-form ids so the log survives referenced rows being
// removed.
@Entity({ name: 'audit_logs' })
export class AuditLog {
  @PrimaryColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'varchar', nullable: true })
  actorId!: string | null;

  @Column({ type: 'varchar', nullable: true })
  actorRole!: string | null;

  @Column()
  action!: string;

  @Column({ type: 'varchar', nullable: true })
  targetType!: string | null;

  @Column({ type: 'varchar', nullable: true })
  targetId!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn()
  createdAt!: Date;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
