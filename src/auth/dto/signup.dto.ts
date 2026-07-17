import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

// End-user sign-up. The organization is resolved automatically from the email
// domain — no organization is selected in the UI. `organizationSlug` remains
// optional for the legacy slug-based flow. There is deliberately no `role`
// field: public sign-up always creates an end user, and admins are provisioned
// only by the super admin.
export class SignupDto {
  @ApiProperty({ example: 'example@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: 'Rema G', description: 'Full name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'Rema' })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({ example: 'G' })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({ example: '+91 90000 00000' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\-()\s]{6,20}$/, { message: 'phone must be a valid phone number' })
  phone?: string;

  @ApiPropertyOptional({ description: 'Legacy: sign up against an org slug' })
  @IsOptional()
  @IsString()
  organizationSlug?: string;
}
