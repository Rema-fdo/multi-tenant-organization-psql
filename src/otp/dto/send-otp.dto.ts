import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum } from 'class-validator';
import { OtpPurpose } from '../../common/enums/otp-purpose.enum';

export class SendOtpDto {
  @ApiProperty({ example: 'admin@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.AdminOnboarding })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}
