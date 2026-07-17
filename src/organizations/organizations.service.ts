import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { isUUID } from 'class-validator';
import { Organization } from './organization.entity';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { slugify } from '../common/utils/slug';
import { EntityStatus } from '../common/enums/status.enum';
import { Role } from '../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { OtpService, SendResult } from '../otp/otp.service';
import { OtpPurpose } from '../common/enums/otp-purpose.enum';
import { AuditService } from '../audit/audit.service';
import { User } from '../users/user.entity';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizations: Repository<Organization>,
    private readonly users: UsersService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateOrganizationDto,
    createdBy: string | null,
  ): Promise<Organization> {
    const code = dto.code.trim().toUpperCase();
    const domain = dto.domain.trim().toLowerCase();

    if (await this.organizations.findOne({ where: { code } })) {
      throw new ConflictException(`Organization code "${code}" already exists`);
    }
    if (await this.organizations.findOne({ where: { domain } })) {
      throw new ConflictException(`Domain "${domain}" is already registered`);
    }

    const slug = await this.ensureUniqueSlug(slugify(dto.name), code);
    const org = this.organizations.create({
      name: dto.name.trim(),
      code,
      domain,
      slug,
      status: EntityStatus.Active,
      createdBy,
    });
    const saved = await this.organizations.save(org);
    await this.audit.record({
      actorId: createdBy,
      actorRole: Role.SuperAdmin,
      action: 'organization.created',
      targetType: 'organization',
      targetId: saved.id,
      metadata: { name: saved.name, code, domain },
    });
    return saved;
  }

  findAll(): Promise<Organization[]> {
    return this.organizations.find({ order: { createdAt: 'DESC' } });
  }

  // Minimal, unauthenticated view (kept for the legacy slug-based sign-up path).
  async listPublic() {
    const orgs = await this.organizations.find({ order: { name: 'ASC' } });
    return orgs.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      domain: org.domain,
    }));
  }

  async findByIdOrThrow(id: string): Promise<Organization> {
    const org = isUUID(id)
      ? await this.organizations.findOne({ where: { id } })
      : null;
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  findById(id: string): Promise<Organization | null> {
    if (!isUUID(id)) return Promise.resolve(null);
    return this.organizations.findOne({ where: { id } });
  }

  findBySlug(slug: string): Promise<Organization | null> {
    return this.organizations.findOne({ where: { slug } });
  }

  findByDomain(domain: string): Promise<Organization | null> {
    return this.organizations.findOne({
      where: { domain: domain.trim().toLowerCase() },
    });
  }

  async update(
    id: string,
    dto: UpdateOrganizationDto,
    actorId: string | null,
  ): Promise<Organization> {
    const org = await this.findByIdOrThrow(id);

    if (dto.code !== undefined) {
      const code = dto.code.trim().toUpperCase();
      if (code !== org.code) {
        const clash = await this.organizations.findOne({
          where: { code, id: Not(org.id) },
        });
        if (clash) {
          throw new ConflictException(`Organization code "${code}" already exists`);
        }
        org.code = code;
      }
    }
    if (dto.domain !== undefined) {
      const domain = dto.domain.trim().toLowerCase();
      if (domain !== org.domain) {
        const clash = await this.organizations.findOne({
          where: { domain, id: Not(org.id) },
        });
        if (clash) {
          throw new ConflictException(`Domain "${domain}" is already registered`);
        }
        org.domain = domain;
      }
    }
    if (dto.name !== undefined) {
      org.name = dto.name.trim();
      org.slug = await this.ensureUniqueSlug(slugify(org.name), org.code, org.id);
    }

    const saved = await this.organizations.save(org);
    await this.audit.record({
      actorId,
      actorRole: Role.SuperAdmin,
      action: 'organization.updated',
      targetType: 'organization',
      targetId: saved.id,
    });
    return saved;
  }

  async setStatus(
    id: string,
    status: EntityStatus,
    actorId: string | null,
  ): Promise<Organization> {
    const org = await this.findByIdOrThrow(id);
    org.status = status;
    const saved = await this.organizations.save(org);
    await this.audit.record({
      actorId,
      actorRole: Role.SuperAdmin,
      action: 'organization.status_changed',
      targetType: 'organization',
      targetId: saved.id,
      metadata: { status },
    });
    return saved;
  }

  // Soft delete (kept for the legacy DELETE route). The unique DB indexes still
  // hold the code/domain, so reuse requires reactivation rather than recreation.
  async remove(id: string, actorId: string | null) {
    const org = await this.findByIdOrThrow(id);
    await this.organizations.softRemove(org);
    await this.audit.record({
      actorId,
      actorRole: Role.SuperAdmin,
      action: 'organization.deleted',
      targetType: 'organization',
      targetId: org.id,
    });
    return { id: org.id };
  }

  // Super admin creates an admin, who is auto-mapped to this organization. An
  // OTP is emailed so the admin can set their own password.
  async createAdmin(
    orgId: string,
    dto: CreateAdminDto,
    actorId: string | null,
  ): Promise<{ admin: User; otp: SendResult }> {
    const org = await this.findByIdOrThrow(orgId);

    const emailDomain = dto.email.split('@')[1]?.toLowerCase();
    if (!emailDomain) {
      throw new BadRequestException('Invalid email address');
    }
    if (emailDomain !== org.domain) {
      throw new BadRequestException(
        `Admin email must use the organization domain "@${org.domain}"`,
      );
    }

    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('That email is already registered');
    }

    const admin = await this.users.create({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone ?? null,
      passwordHash: null,
      role: Role.OrgAdmin,
      organizationId: org.id,
      status: EntityStatus.Active,
      emailVerified: false,
      otpVerified: false,
    });

    const otp = await this.otp.send(admin.email, OtpPurpose.AdminOnboarding);
    await this.audit.record({
      actorId,
      actorRole: Role.SuperAdmin,
      action: 'admin.created',
      targetType: 'user',
      targetId: admin.id,
      metadata: { organizationId: org.id },
    });
    return { admin, otp };
  }

  async listAdmins(orgId: string): Promise<User[]> {
    await this.findByIdOrThrow(orgId);
    return this.users.listAdminsForOrg(orgId);
  }

  // Guarantees a unique slug by appending the (lowercased) code, then a counter.
  private async ensureUniqueSlug(
    base: string,
    code: string,
    ignoreId?: string,
  ): Promise<string> {
    const candidates = [base, `${base}-${code.toLowerCase()}`];
    for (const candidate of candidates) {
      if (await this.isSlugFree(candidate, ignoreId)) return candidate;
    }
    let n = 2;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const candidate = `${base}-${n}`;
      if (await this.isSlugFree(candidate, ignoreId)) return candidate;
      n += 1;
    }
  }

  private async isSlugFree(slug: string, ignoreId?: string): Promise<boolean> {
    const found = await this.organizations.findOne({
      where: ignoreId ? { slug, id: Not(ignoreId) } : { slug },
    });
    return !found;
  }
}
