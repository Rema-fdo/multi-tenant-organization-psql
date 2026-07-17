import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { OtpService } from './otp.service';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResponseMessage } from '../common/decorators/response-message.decorator';

// Public OTP endpoints. `POST /otp/send` doubles as "resend" — calling it again
// simply issues a fresh code (subject to rate limiting).
@ApiTags('OTP')
@Controller('otp')
export class OtpController {
  constructor(private readonly otp: OtpService) {}

  @Post('send')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('OTP sent')
  @ApiOperation({ summary: 'Send (or resend) a one-time code to an email' })
  async send(@Body() dto: SendOtpDto) {
    const result = await this.otp.send(dto.email, dto.purpose);
    return {
      email: result.email,
      purpose: result.purpose,
      expiresAt: result.expiresAt,
      // Only populated in non-production (config.otp.exposeInResponse).
      ...(result.devCode ? { devCode: result.devCode } : {}),
    };
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('OTP verified')
  @ApiOperation({ summary: 'Verify a one-time code' })
  async verify(@Body() dto: VerifyOtpDto) {
    await this.otp.verify(dto.email, dto.purpose, dto.otp);
    return { email: dto.email.toLowerCase(), purpose: dto.purpose, verified: true };
  }
}
