import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EntityStatus } from '../../common/enums/status.enum';

// Editable fields of a custom feature. `code` is intentionally omitted — it is
// immutable once created so that end-user feature checks keep resolving.
export class UpdateCustomFeatureDto {
  @ApiPropertyOptional({ example: 'Cultural Activities' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ example: 'Cultural events and activities' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional({ enum: EntityStatus })
  @IsOptional()
  @IsEnum(EntityStatus)
  status?: EntityStatus;
}
