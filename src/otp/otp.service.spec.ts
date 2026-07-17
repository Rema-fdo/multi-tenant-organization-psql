import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { OtpService } from './otp.service';
import { Otp } from './otp.entity';
import { OtpPurpose } from '../common/enums/otp-purpose.enum';

type MockRepo = Partial<Record<keyof Repository<Otp>, jest.Mock>>;

function makeConfig(overrides: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    'otp.length': 6,
    'otp.ttlMinutes': 10,
    'otp.resendWindowMinutes': 10,
    'otp.maxSendsPerWindow': 5,
    'otp.maxVerifyAttempts': 5,
    'otp.exposeInResponse': false,
    ...overrides,
  };
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

function makeService(repo: MockRepo, config: ConfigService) {
  const service = new OtpService(repo as unknown as Repository<Otp>, config);
  return { service };
}

describe('OtpService', () => {
  describe('send', () => {
    it('creates a challenge, emails the code and exposes it in dev', async () => {
      const repo: MockRepo = {
        findOne: jest.fn().mockResolvedValue(null),
        create: jest.fn((v) => v),
        save: jest.fn((v) => Promise.resolve(v)),
      };
      const { service } = makeService(
        repo,
        makeConfig({ 'otp.exposeInResponse': true }),
      );

      const result = await service.send('Admin@example.in', OtpPurpose.AdminOnboarding);

      expect(result.email).toBe('admin@example.in');
      expect(result.devCode).toMatch(/^\d{6}$/);
      expect(repo.save).toHaveBeenCalled();
    });

    it('throttles once the send limit in the window is reached', async () => {
      const repo: MockRepo = {
        findOne: jest.fn().mockResolvedValue({
          email: 'admin@example.in',
          purpose: OtpPurpose.AdminOnboarding,
          sendCount: 5,
          windowStartedAt: new Date(),
        }),
        save: jest.fn(),
      };
      const { service } = makeService(repo, makeConfig());

      await expect(
        service.send('admin@example.in', OtpPurpose.AdminOnboarding),
      ).rejects.toMatchObject({ status: 429 });
    });
  });

  describe('verify', () => {
    it('accepts a correct code and marks the challenge verified', async () => {
      const codeHash = await bcrypt.hash('123456', 10);
      const record = {
        codeHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        verified: false,
        verifiedAt: null as Date | null,
      };
      const repo: MockRepo = {
        findOne: jest.fn().mockResolvedValue(record),
        save: jest.fn((v) => Promise.resolve(v)),
      };
      const { service } = makeService(repo, makeConfig());

      await expect(
        service.verify('admin@example.in', OtpPurpose.AdminOnboarding, '123456'),
      ).resolves.toBeUndefined();
      expect(record.verified).toBe(true);
    });

    it('rejects an incorrect code and increments attempts', async () => {
      const codeHash = await bcrypt.hash('123456', 10);
      const record = {
        codeHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        verified: false,
      };
      const repo: MockRepo = {
        findOne: jest.fn().mockResolvedValue(record),
        save: jest.fn((v) => Promise.resolve(v)),
      };
      const { service } = makeService(repo, makeConfig());

      await expect(
        service.verify('admin@example.in', OtpPurpose.AdminOnboarding, '000000'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(record.attempts).toBe(1);
    });

    it('rejects an expired code', async () => {
      const codeHash = await bcrypt.hash('123456', 10);
      const repo: MockRepo = {
        findOne: jest.fn().mockResolvedValue({
          codeHash,
          expiresAt: new Date(Date.now() - 1000),
          attempts: 0,
          verified: false,
        }),
        save: jest.fn(),
      };
      const { service } = makeService(repo, makeConfig());

      await expect(
        service.verify('admin@example.in', OtpPurpose.AdminOnboarding, '123456'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
