# Feature Platform API (PostgreSQL / TypeORM)

Multi-tenant NestJS API for Super Admin / Organization Admin / End User, extended
from the original feature-flag project. Data layer is TypeORM against PostgreSQL.

- JWT auth with custom `JwtAuthGuard` + `RolesGuard` (roles: `super_admin`,
  `org_admin`, `end_user`), access + refresh tokens.
- `bcryptjs` for passwords, OTP hashes and refresh-token hashes.
- Email OTP onboarding for admins, forgot/reset password, rate limiting.
- Global response envelope `{ success, message, data }` via interceptor +
  centralised `AllExceptionsFilter`; request logging interceptor.
- Swagger UI at `/api/docs`.

## Prerequisites

- Node.js 18+ and npm.
- A PostgreSQL database (Neon/Supabase/RDS/local). Set `DATABASE_URL` in `.env`.

## Run

```bash
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run seed                # seeds 8 features + a Super Admin
npm run start:dev           # http://localhost:4000/api  (docs at /api/docs)
```

In non-production, TypeORM `synchronize` creates/updates tables on boot. For
production set `NODE_ENV=production` and use migrations:

```bash
npm run build
npm run migration:run
npm run seed
npm run start:prod
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run start:dev` | Watch-mode dev server. |
| `npm run seed` | Seed predefined features + Super Admin (idempotent). |
| `npm run migration:run` / `migration:revert` | Apply / revert migrations. |
| `npm test` | Jest unit tests (no DB). |
| `npm run test:e2e` | e2e tests (requires a database). |

## Super admin

`SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` back the seeded database row and the
email-based login. `SUPER_ADMIN_USERNAME` still works with the legacy username
login. The email account is created by `npm run seed`.

## Endpoints

See [`../../../docs/API.md`](../../../docs/API.md) for the full reference and
[`../../../docs/postman_collection.json`](../../../docs/postman_collection.json)
for a ready-to-run Postman collection. Summary:

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/super-admin/login`, `/auth/signup`, `/auth/login`, `/auth/set-password`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/refresh` |
| OTP | `POST /otp/send`, `POST /otp/verify` |
| Super Admin | `POST/GET /organizations`, `GET/PATCH /organizations/:id`, `PATCH /organizations/:id/status`, `POST/GET /organizations/:id/admins`, `DELETE /organizations/:id` |
| Features | `GET /features` |
| Admin | `GET/POST /organization/features`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/status` |
| End User | `GET /my/features`, `POST /my/features/check` |
| Legacy | `/feature-flags` CRUD, `POST /features/check` (unchanged) |

## How it differs from the original

- Adds organizations (`code`, `domain`, `status`, soft delete), richer users,
  a global feature catalogue with per-org enablement, OTP, refresh tokens and an
  audit log.
- Super admin can be a real database row (seeded) in addition to the legacy
  config account.
- All responses are wrapped in the `{ success, message, data }` envelope.
