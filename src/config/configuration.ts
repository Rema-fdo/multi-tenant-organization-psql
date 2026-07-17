export interface AppConfig {
  env: string;
  port: number;
  database: {
    url: string;
    ssl: boolean;
  };
  webOrigin: string;
  jwt: {
    secret: string;
    // Access token lifetime (kept as the historical `expiresIn` env for
    // backwards compatibility) and a longer-lived refresh token lifetime.
    expiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
  };
  superAdmin: {
    // Config-based operator account. `username` is kept for backwards
    // compatibility with the original login form; `email`/`password` back the
    // seeded database Super Admin row.
    username: string;
    email: string;
    password: string;
  };
  otp: {
    // OTP length, time-to-live and how many times an OTP may be requested /
    // verified inside the resend window before the caller is throttled.
    length: number;
    ttlMinutes: number;
    resendWindowMinutes: number;
    maxSendsPerWindow: number;
    maxVerifyAttempts: number;
    // In non-production the generated OTP is returned in the API response and
    // logged, so the flow can be exercised without a real mailbox.
    exposeInResponse: boolean;
    // Fixed OTP for development/testing. When set, every issued OTP is exactly
    // this value (so verification always succeeds with it). Empty disables it
    // and codes are randomly generated. Defaults to "1234" outside production.
    masterCode: string;
  };
}

const isProd = (process.env.NODE_ENV ?? 'development') === 'production';

export default (): AppConfig => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '4000', 10),
  database: {
    url:
      process.env.DATABASE_URL ??
      'postgresql://neondb_owner:npg_pFQWJzLr8ay2@ep-autumn-rice-adb0s1pu.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require',
    ssl: process.env.DATABASE_SSL === 'true',
  },
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-only-secret',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET ??
      process.env.JWT_SECRET ??
      'dev-only-refresh-secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  superAdmin: {
    username: process.env.SUPER_ADMIN_USERNAME ?? 'superadmin',
    email: (process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@system.local').toLowerCase(),
    password: process.env.SUPER_ADMIN_PASSWORD ?? 'super-secret-password',
  },
  otp: {
    length: parseInt(process.env.OTP_LENGTH ?? '6', 10),
    ttlMinutes: parseInt(process.env.OTP_TTL_MINUTES ?? '10', 10),
    resendWindowMinutes: parseInt(process.env.OTP_RESEND_WINDOW_MINUTES ?? '10', 10),
    maxSendsPerWindow: parseInt(process.env.OTP_MAX_SENDS_PER_WINDOW ?? '5', 10),
    maxVerifyAttempts: parseInt(process.env.OTP_MAX_VERIFY_ATTEMPTS ?? '5', 10),
    exposeInResponse: process.env.OTP_EXPOSE_IN_RESPONSE
      ? process.env.OTP_EXPOSE_IN_RESPONSE === 'true'
      : !isProd,
    masterCode: process.env.OTP_MASTER_CODE ?? (isProd ? '' : '1234'),
  },
});
