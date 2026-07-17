import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './audit-log.entity';

export interface AuditEntry {
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(
    @InjectRepository(AuditLog)
    private readonly logs: Repository<AuditLog>,
  ) {}

  // Fire-and-forget: auditing must never break the primary operation, so a
  // logging failure is swallowed (and reported) rather than thrown.
  async record(entry: AuditEntry): Promise<void> {
    try {
      const row = this.logs.create({
        actorId: entry.actorId ?? null,
        actorRole: entry.actorRole ?? null,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        metadata: entry.metadata ?? null,
      });
      await this.logs.save(row);
    } catch (err) {
      this.logger.warn(
        `Failed to write audit log "${entry.action}": ${
          err instanceof Error ? err.message : 'unknown error'
        }`,
      );
    }
  }
}
