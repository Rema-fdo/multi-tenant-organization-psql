import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../common/enums/role.enum';
import { EntityStatus } from '../common/enums/status.enum';
import { User } from './user.entity';

// Safe, serialisable projection of a User. Never exposes passwordHash.
export class UserView {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  firstName!: string;

  @ApiProperty()
  lastName!: string;

  @ApiProperty({ nullable: true })
  phone!: string | null;

  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiProperty({ nullable: true, description: 'FK into the roles table' })
  roleId!: string | null;

  @ApiProperty({ nullable: true })
  organizationId!: string | null;

  @ApiProperty({ enum: EntityStatus })
  status!: EntityStatus;

  @ApiProperty()
  emailVerified!: boolean;

  @ApiProperty()
  otpVerified!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export function toUserView(user: User): UserView {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    roleId: user.roleId,
    organizationId: user.organizationId,
    status: user.status,
    emailVerified: user.emailVerified,
    otpVerified: user.otpVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
