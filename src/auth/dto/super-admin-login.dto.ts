import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

// Either an email (matches the seeded Super Admin row) or the legacy config
// username may be supplied. Validation that at least one is present happens in
// the service.
export class SuperAdminLoginDto {
  @ApiPropertyOptional({ example: 'superadmin@system.local' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ example: 'superadmin' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({ example: 'super-secret-password' })
  @IsString()
  @MinLength(1)
  password!: string;
}
