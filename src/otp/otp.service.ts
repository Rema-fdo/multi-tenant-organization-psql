import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { Otp } from './otp.entity';
import { OtpPurpose } from '../common/enums/otp-purpose.enum';

const SALT_ROUNDS = 10;

export interface SendResult {
  email: string;
  purpose: OtpPurpose;
  expiresAt: Date;
  // Present only when otp.exposeInResponse is on (dev). Never in production.
  devCode?: string;
}

@Injectable()
export class OtpService {
  private readonly logger = new Logger('Otp');

  constructor(
    @InjectRepository(Otp)
    private readonly otps: Repository<Otp>,
    private readonly config: ConfigService,
  ) {}

  get exposeCodes(): boolean {
    return this.config.get<boolean>('otp.exposeInResponse') ?? false;
  }

  // Fixed dev/testing OTP. When non-empty, every issued code is exactly this
  // value, so verification always succeeds with it (default "1234" in dev).
  get masterCode(): string {
    return this.config.get<string>('otp.masterCode') ?? '';
  }

  // Create or refresh the OTP challenge for (email, purpose), enforce resend
  // throttling, email the code and return it (in dev) so the flow is testable.
  async send(email: string, purpose: OtpPurpose): Promise<SendResult> {
    const normalized = email.toLowerCase();
    const now = new Date();
    const length = this.config.get<number>('otp.length') ?? 6;
    const ttlMinutes = this.config.get<number>('otp.ttlMinutes') ?? 10;
    const windowMinutes =
      this.config.get<number>('otp.resendWindowMinutes') ?? 10;
    const maxSends = this.config.get<number>('otp.maxSendsPerWindow') ?? 5;

    let record = await this.otps.findOne({
      where: { email: normalized, purpose },
    });

    // Reset the resend window if it has elapsed (or this is the first send).
    const windowElapsed =
      !record ||
      now.getTime() - record.windowStartedAt.getTime() >
        windowMinutes * 60_000;

    if (record && !windowElapsed && record.sendCount >= maxSends) {
      throw new HttpException(
        'Too many OTP requests. Please wait a few minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // A configured master code overrides random generation so the flow is
    // deterministic in dev/testing; otherwise a random code is generated.
    const code = this.masterCode || this.generateCode(length);
    const codeHash = await bcrypt.hash(code, SALT_ROUNDS);
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);

    if (!record) {
      record = this.otps.create({
        email: normalized,
        purpose,
        codeHash,
        expiresAt,
        verified: false,
        verifiedAt: null,
        attempts: 0,
        sendCount: 1,
        windowStartedAt: now,
      });
    } else {
      record.codeHash = codeHash;
      record.expiresAt = expiresAt;
      record.verified = false;
      record.verifiedAt = null;
      record.attempts = 0;
      record.sendCount = windowElapsed ? 1 : record.sendCount + 1;
      record.windowStartedAt = windowElapsed ? now : record.windowStartedAt;
    }
    await this.otps.save(record);

    // No email is sent: this build has no mail layer. The code is logged and
    // (in dev) returned in the response so the flow is fully testable.
    if (this.exposeCodes) {
      this.logger.log(`OTP for ${normalized} (${purpose}): ${code}`);
    }

    return {
      email: normalized,
      purpose,
      expiresAt,
      devCode: this.exposeCodes ? code : undefined,
    };
  }

  // Validate a submitted code and mark the challenge verified. Throws on
  // expiry, too many attempts or mismatch.
  async verify(
    email: string,
    purpose: OtpPurpose,
    code: string,
  ): Promise<void> {
    const normalized = email.toLowerCase();
    const maxAttempts = this.config.get<number>('otp.maxVerifyAttempts') ?? 5;
    const record = await this.otps.findOne({
      where: { email: normalized, purpose },
    });
    if (!record) {
      throw new BadRequestException('No verification code found. Request a new one.');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code has expired. Request a new one.');
    }
    if (record.attempts >= maxAttempts) {
      throw new HttpException(
        'Too many incorrect attempts. Request a new code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const ok = await bcrypt.compare(code, record.codeHash);
    if (!ok) {
      record.attempts += 1;
      await this.otps.save(record);
      throw new BadRequestException('Invalid verification code.');
    }

    record.verified = true;
    record.verifiedAt = new Date();
    await this.otps.save(record);
  }

  // Ensure a previously verified, unexpired challenge exists, then remove it.
  // Used by set-password after a separate /otp/verify step.
  async assertVerifiedAndConsume(
    email: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    const normalized = email.toLowerCase();
    const record = await this.otps.findOne({
      where: { email: normalized, purpose },
    });
    if (!record || !record.verified) {
      throw new BadRequestException('Please verify the OTP before continuing.');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification has expired. Start again.');
    }
    await this.otps.remove(record);
  }

  // Verify a code and consume it in a single step. Used by reset-password.
  async verifyAndConsume(
    email: string,
    purpose: OtpPurpose,
    code: string,
  ): Promise<void> {
    await this.verify(email, purpose, code);
    const record = await this.otps.findOne({
      where: { email: email.toLowerCase(), purpose },
    });
    if (record) await this.otps.remove(record);
  }

  private generateCode(length: number): string {
    const max = 10 ** length;
    return randomInt(0, max).toString().padStart(length, '0');
  }
}
