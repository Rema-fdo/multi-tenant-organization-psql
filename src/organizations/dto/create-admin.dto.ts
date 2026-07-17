import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

// Super admin creates an organization admin. No password is entered here — the
// admin sets it after verifying the OTP that is emailed to them.
export class CreateAdminDto {
  @ApiProperty({ example: 'Rema' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  firstName!: string;

  @ApiProperty({ example: 'G' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  lastName!: string;

  @ApiProperty({ example: 'example@example.in' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+91 90000 00000' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\-()\s]{6,20}$/, { message: 'phone must be a valid phone number' })
  phone?: string;
}
