import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { EntityStatus } from '../../common/enums/status.enum';

export class UpdateOrganizationStatusDto {
  @ApiProperty({ enum: EntityStatus, example: EntityStatus.Inactive })
  @IsEnum(EntityStatus)
  status!: EntityStatus;
}
