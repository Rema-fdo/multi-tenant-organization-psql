import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsFQDN,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateOrganizationDto {
  @ApiPropertyOptional({ example: 'example Technologies' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ example: 'example' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'code may only contain letters, numbers, hyphens and underscores',
  })
  code?: string;

  @ApiPropertyOptional({ example: 'example.in' })
  @IsOptional()
  @IsFQDN({}, { message: 'domain must be a valid domain name, e.g. example.in' })
  domain?: string;
}
