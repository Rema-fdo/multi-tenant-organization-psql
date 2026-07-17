import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { EntityStatus } from '../../common/enums/status.enum';

export class UpdateUserStatusDto {
  @ApiProperty({ enum: EntityStatus, example: EntityStatus.Inactive })
  @IsEnum(EntityStatus)
  status!: EntityStatus;
}
