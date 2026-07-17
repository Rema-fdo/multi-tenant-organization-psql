import { ApiProperty } from '@nestjs/swagger';
import {
  IsFQDN,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateOrganizationDto {
  @ApiProperty({ example: 'example' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 'example', description: 'Short unique code' })
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'code may only contain letters, numbers, hyphens and underscores',
  })
  code!: string;

  @ApiProperty({ example: 'example.in', description: 'Unique email domain' })
  @IsFQDN({}, { message: 'domain must be a valid domain name, e.g. example.in' })
  domain!: string;
}
