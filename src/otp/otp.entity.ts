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
import { OtpPurpose } from '../common/enums/otp-purpose.enum';

// One active OTP challenge per (email, purpose). The code itself is stored as a
// bcrypt hash, never in plaintext. `attempts` backs verify rate-limiting and
// `sendCount` / `windowStartedAt` back resend rate-limiting.
@Entity({ name: 'otps' })
@Index(['email', 'purpose'], { unique: true })
export class Otp {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  email!: string;

  @Column({ type: 'varchar' })
  purpose!: OtpPurpose;

  @Column()
  codeHash!: string;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ default: false })
  verified!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  verifiedAt!: Date | null;

  // Verify attempts against the current code.
  @Column({ default: 0 })
  attempts!: number;

  // Resend throttling within a rolling window.
  @Column({ default: 0 })
  sendCount!: number;

  @Column({ type: 'timestamptz' })
  windowStartedAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  assignId() {
    if (!this.id) this.id = randomUUID();
  }
}
