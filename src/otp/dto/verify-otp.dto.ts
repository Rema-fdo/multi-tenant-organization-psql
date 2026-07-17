import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString, Length } from 'class-validator';
import { OtpPurpose } from '../../common/enums/otp-purpose.enum';

export class VerifyOtpDto {
  @ApiProperty({ example: 'admin@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.AdminOnboarding })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(4, 10)
  otp!: string;
}
