import { ApiProperty } from '@nestjs/swagger';
import { EntityStatus } from '../common/enums/status.enum';
import { Organization } from './organization.entity';

export class OrganizationView {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'example' })
  name!: string;

  @ApiProperty({ example: 'example' })
  code!: string;

  @ApiProperty({ example: 'example.in' })
  domain!: string;

  @ApiProperty({ example: 'example' })
  slug!: string;

  @ApiProperty({ enum: EntityStatus })
  status!: EntityStatus;

  @ApiProperty({ nullable: true })
  createdBy!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export function toOrganizationView(org: Organization): OrganizationView {
  return {
    id: org.id,
    name: org.name,
    code: org.code,
    domain: org.domain,
    slug: org.slug,
    status: org.status,
    createdBy: org.createdBy,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}
