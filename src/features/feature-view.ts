import { ApiProperty } from '@nestjs/swagger';
import { EntityStatus } from '../common/enums/status.enum';
import { Feature } from './feature.entity';

export class FeatureView {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'Dashboard' })
  name!: string;

  @ApiProperty({ example: 'dashboard' })
  code!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: EntityStatus })
  status!: EntityStatus;

  @ApiProperty({
    example: null,
    nullable: true,
    description: 'Owning organization for custom features; null when global.',
  })
  organizationId!: string | null;

  @ApiProperty({
    example: false,
    description: 'True for org-specific custom features, false for global ones.',
  })
  custom!: boolean;
}

// A feature paired with whether it is enabled for a specific organization.
export class OrgFeatureView {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'Dashboard' })
  name!: string;

  @ApiProperty({ example: 'dashboard' })
  code!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: true })
  enabled!: boolean;

  @ApiProperty({
    example: false,
    description: 'True when this feature is a custom feature owned by the org.',
  })
  custom!: boolean;
}

export function toFeatureView(feature: Feature): FeatureView {
  return {
    id: feature.id,
    name: feature.name,
    code: feature.code,
    description: feature.description,
    status: feature.status,
    organizationId: feature.organizationId,
    custom: feature.organizationId != null,
  };
}
