import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Otp } from './otp.entity';
import { OtpService } from './otp.service';
import { OtpController } from './otp.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Otp])],
  providers: [OtpService],
  controllers: [OtpController],
  // Exported so AuthService (set/reset password) and OrganizationsService
  // (admin onboarding) can trigger and consume OTPs.
  exports: [OtpService],
})
export class OtpModule {}
