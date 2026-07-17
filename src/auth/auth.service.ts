import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { OrganizationsService } from '../organizations/organizations.service';
import { Organization } from '../organizations/organization.entity';
import { Role } from '../common/enums/role.enum';
import { EntityStatus } from '../common/enums/status.enum';
import { JwtPayload } from './types/jwt-payload';
import { RefreshToken } from './refresh-token.entity';
import { OtpService } from '../otp/otp.service';
import { OtpPurpose } from '../common/enums/otp-purpose.enum';
import { AuditService } from '../audit/audit.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { SuperAdminLoginDto } from './dto/super-admin-login.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

const SALT_ROUNDS = 10;
const CONFIG_SUPER_ADMIN_SUB = 'super-admin';

export interface AuthUserPayload {
  id: string;
  email: string | null;
  firstName?: string;
  lastName?: string;
  role: Role;
  organizationId: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  user: AuthUserPayload;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly organizations: OrganizationsService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

  // --- Super Admin -----------------------------------------------------------

  async superAdminLogin(dto: SuperAdminLoginDto): Promise<AuthResult> {
    const expectedUser = this.config.get<string>('superAdmin.username');
    const expectedEmail = this.config.get<string>('superAdmin.email');
    const expectedPass = this.config.get<string>('superAdmin.password');

    // 1) Database Super Admin row by email.
    if (dto.email) {
      const email = dto.email.toLowerCase();
      const user = await this.users.findByEmail(email);
      if (
        user &&
        user.role === Role.SuperAdmin &&
        user.passwordHash &&
        (await bcrypt.compare(dto.password, user.passwordHash))
      ) {
        return this.issueTokensForUser(user, null);
      }
      // 2) Config fallback by email.
      if (email === expectedEmail && dto.password === expectedPass) {
        return this.issueConfigSuperAdminTokens();
      }
    }

    // 3) Legacy config fallback by username.
    if (dto.username && dto.username === expectedUser && dto.password === expectedPass) {
      return this.issueConfigSuperAdminTokens();
    }

    throw new UnauthorizedException('Invalid super admin credentials');
  }

  // --- End user / admin sign-up & login --------------------------------------

  async signup(dto: SignupDto): Promise<AuthResult> {
    const org = await this.resolveSignupOrganization(dto);
    if (org.status !== EntityStatus.Active) {
      throw new ForbiddenException('Organization is not active');
    }

    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('That email is already registered');
    }

    // Public sign-up always creates an end user. Admins are provisioned only by
    // the super admin (organizations.createAdmin) — never via self-service — so
    // a client-supplied role can never escalate privileges here.
    const role = Role.EndUser;
    const { firstName, lastName } = splitName(dto);
    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = await this.users.create({
      email: dto.email,
      passwordHash,
      role,
      organizationId: org.id,
      firstName,
      lastName,
      phone: dto.phone ?? null,
      status: EntityStatus.Active,
      emailVerified: true,
      otpVerified: false,
    });

    await this.audit.record({
      actorId: user.id,
      actorRole: role,
      action: 'user.signed_up',
      targetType: 'user',
      targetId: user.id,
      metadata: { organizationId: org.id },
    });
    return this.issueTokensForUser(user, org);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findByEmail(dto.email);
    if (!user || !user.passwordHash) {
      // No password set yet (admin not onboarded) is treated as invalid to
      // avoid leaking which emails exist / are pending.
      throw new UnauthorizedException('Invalid email or password');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.status !== EntityStatus.Active) {
      throw new ForbiddenException('Your account has been deactivated');
    }

    let org: Organization | null = null;
    if (user.organizationId) {
      org = await this.organizations.findById(user.organizationId);
      if (!org || org.deletedAt || org.status !== EntityStatus.Active) {
        throw new ForbiddenException('Your organization has been deactivated');
      }
    }
    return this.issueTokensForUser(user, org);
  }

  // --- Password onboarding / recovery ----------------------------------------

  async setPassword(dto: SetPasswordDto): Promise<AuthResult> {
    const purpose = dto.purpose ?? OtpPurpose.AdminOnboarding;
    await this.otp.assertVerifiedAndConsume(dto.email, purpose);

    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new NotFoundException('Account not found');

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    const updated = await this.users.setPassword(user, passwordHash);

    await this.audit.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'user.password_set',
      targetType: 'user',
      targetId: user.id,
    });

    const org = updated.organizationId
      ? await this.organizations.findById(updated.organizationId)
      : null;
    return this.issueTokensForUser(updated, org);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.users.findByEmail(dto.email);
    // Respond the same way whether or not the account exists (no enumeration).
    if (!user) {
      return { email: dto.email.toLowerCase(), sent: true };
    }
    const result = await this.otp.send(dto.email, OtpPurpose.ForgotPassword);
    return {
      email: result.email,
      sent: true,
      expiresAt: result.expiresAt,
      ...(result.devCode ? { devCode: result.devCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    await this.otp.verifyAndConsume(
      dto.email,
      OtpPurpose.ForgotPassword,
      dto.otp,
    );
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new NotFoundException('Account not found');

    const passwordHash = await bcrypt.hash(dto.newPassword, SALT_ROUNDS);
    await this.users.setPassword(user, passwordHash);
    // Existing refresh tokens are invalidated on a password reset.
    await this.refreshTokens.update({ userId: user.id }, { revoked: true });

    await this.audit.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'user.password_reset',
      targetType: 'user',
      targetId: user.id,
    });
    return { email: user.email, reset: true };
  }

  // --- Refresh ---------------------------------------------------------------

  async refresh(dto: RefreshTokenDto): Promise<AuthResult> {
    let payload: JwtPayload & { type?: string };
    try {
      payload = this.jwt.verify(dto.refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Not a refresh token');
    }

    // Stateless refresh for the config-based super admin (no DB row exists).
    if (payload.sub === CONFIG_SUPER_ADMIN_SUB) {
      return this.issueConfigSuperAdminTokens();
    }

    const user = await this.users.findById(payload.sub);
    if (!user) throw new UnauthorizedException('Account not found');

    // Match the presented token against a stored, non-revoked hash.
    const active = await this.refreshTokens.find({
      where: { userId: user.id, revoked: false },
    });
    let matched: RefreshToken | null = null;
    for (const row of active) {
      if (
        row.expiresAt.getTime() > Date.now() &&
        (await bcrypt.compare(dto.refreshToken, row.tokenHash))
      ) {
        matched = row;
        break;
      }
    }
    if (!matched) {
      throw new UnauthorizedException('Refresh token is no longer valid');
    }
    // Rotate: revoke the used token, then issue a fresh pair.
    matched.revoked = true;
    await this.refreshTokens.save(matched);

    const org = user.organizationId
      ? await this.organizations.findById(user.organizationId)
      : null;
    return this.issueTokensForUser(user, org);
  }

  // --- Helpers ---------------------------------------------------------------

  private async resolveSignupOrganization(dto: SignupDto): Promise<Organization> {
    if (dto.organizationSlug) {
      const org = await this.organizations.findBySlug(dto.organizationSlug);
      if (!org) {
        throw new NotFoundException(
          `No organization found for "${dto.organizationSlug}"`,
        );
      }
      return org;
    }
    const domain = dto.email.split('@')[1]?.toLowerCase();
    if (!domain) throw new BadRequestException('Invalid email address');
    const org = await this.organizations.findByDomain(domain);
    if (!org) {
      throw new NotFoundException('Organization not registered');
    }
    return org;
  }

  private async issueTokensForUser(
    user: User,
    org: Organization | null,
  ): Promise<AuthResult> {
    const organization =
      org ??
      (user.organizationId
        ? await this.organizations.findById(user.organizationId)
        : null);

    const accessToken = this.jwt.sign({
      sub: user.id,
      role: user.role,
      organizationId: user.organizationId ?? undefined,
      email: user.email,
    });
    const refreshToken = this.signRefreshToken(user.id, user.role);
    await this.persistRefreshToken(user.id, refreshToken);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
        organizationName: organization?.name ?? null,
        organizationSlug: organization?.slug ?? null,
      },
    };
  }

  private issueConfigSuperAdminTokens(): AuthResult {
    const accessToken = this.jwt.sign({
      sub: CONFIG_SUPER_ADMIN_SUB,
      role: Role.SuperAdmin,
    });
    const refreshToken = this.signRefreshToken(
      CONFIG_SUPER_ADMIN_SUB,
      Role.SuperAdmin,
    );
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      user: {
        id: CONFIG_SUPER_ADMIN_SUB,
        email: this.config.get<string>('superAdmin.email') ?? null,
        role: Role.SuperAdmin,
        organizationId: null,
        organizationName: null,
        organizationSlug: null,
      },
    };
  }

  private signRefreshToken(sub: string, role: Role): string {
    return this.jwt.sign(
      { sub, role, type: 'refresh' },
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
      },
    );
  }

  private async persistRefreshToken(userId: string, token: string) {
    const decoded = this.jwt.decode(token) as { exp?: number } | null;
    const expiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const tokenHash = await bcrypt.hash(token, SALT_ROUNDS);
    const row = this.refreshTokens.create({
      userId,
      tokenHash,
      expiresAt,
      revoked: false,
    });
    await this.refreshTokens.save(row);
  }
}

function splitName(dto: SignupDto): { firstName: string; lastName: string } {
  if (dto.firstName || dto.lastName) {
    return { firstName: dto.firstName ?? '', lastName: dto.lastName ?? '' };
  }
  const parts = (dto.name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}
