import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { OtpPurpose } from '../../common/enums/otp-purpose.enum';

// Called after /otp/verify to set the initial password for an admin (or any
// account onboarded via OTP). Requires a previously verified, unexpired OTP.
export class SetPasswordDto {
  @ApiProperty({ example: 'example@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongP@ssw0rd', minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ enum: OtpPurpose, default: OtpPurpose.AdminOnboarding })
  @IsOptional()
  @IsEnum(OtpPurpose)
  purpose?: OtpPurpose;
}
