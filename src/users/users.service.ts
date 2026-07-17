import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { isUUID } from 'class-validator';
import { User } from './user.entity';
import { RoleEntity } from '../roles/role.entity';
import { Role } from '../common/enums/role.enum';
import { EntityStatus } from '../common/enums/status.enum';

export interface CreateUserInput {
  email: string;
  passwordHash?: string | null;
  role: Role;
  organizationId: string | null;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  status?: EntityStatus;
  emailVerified?: boolean;
  otpVerified?: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(RoleEntity)
    private readonly roles: Repository<RoleEntity>,
  ) {}

  // Resolve a role code to its row id in the normalised roles table.
  private async roleIdForCode(code: Role): Promise<string | null> {
    const row = await this.roles.findOne({ where: { code } });
    return row?.id ?? null;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email: email.toLowerCase() } });
  }

  findById(id: string): Promise<User | null> {
    if (!isUUID(id)) return Promise.resolve(null);
    return this.users.findOne({ where: { id } });
  }

  async create(input: CreateUserInput): Promise<User> {
    const user = this.users.create({
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash ?? null,
      role: input.role,
      // Map to the normalised roles table; the code stays as a fast cache.
      roleId: await this.roleIdForCode(input.role),
      organizationId: input.organizationId,
      firstName: input.firstName ?? '',
      lastName: input.lastName ?? '',
      phone: input.phone ?? null,
      status: input.status ?? EntityStatus.Active,
      emailVerified: input.emailVerified ?? false,
      otpVerified: input.otpVerified ?? false,
    });
    return this.users.save(user);
  }

  // Admin view: every persisted account inside one organization. The super
  // admin row is never tenant-scoped, so it is naturally excluded.
  listByOrg(organizationId: string): Promise<User[]> {
    return this.users.find({
      where: { organizationId, role: Not(Role.SuperAdmin) },
      order: { createdAt: 'DESC' },
    });
  }

  // Fetch a user only if it belongs to the given organization. Existence and
  // scope are deliberately indistinguishable so an admin cannot probe ids in
  // other organizations.
  async findByIdInOrg(id: string, organizationId: string): Promise<User> {
    const user = isUUID(id)
      ? await this.users.findOne({ where: { id } })
      : null;
    if (!user || user.organizationId !== organizationId) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async setStatus(
    id: string,
    organizationId: string,
    status: EntityStatus,
  ): Promise<User> {
    const user = await this.findByIdInOrg(id, organizationId);
    user.status = status;
    return this.users.save(user);
  }

  // Complete onboarding / reset: set the password and mark the account ready.
  async setPassword(user: User, passwordHash: string): Promise<User> {
    user.passwordHash = passwordHash;
    user.emailVerified = true;
    user.otpVerified = true;
    if (user.status !== EntityStatus.Inactive) {
      user.status = EntityStatus.Active;
    }
    return this.users.save(user);
  }

  save(user: User): Promise<User> {
    return this.users.save(user);
  }

  listAdminsForOrg(organizationId: string): Promise<User[]> {
    return this.users.find({
      where: { organizationId, role: Role.OrgAdmin },
      order: { createdAt: 'DESC' },
    });
  }
}
