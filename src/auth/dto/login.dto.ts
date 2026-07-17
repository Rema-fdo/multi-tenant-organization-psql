import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

// Universal login for org admins and end users.
export class LoginDto {
  @ApiProperty({ example: 'example@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongP@ssw0rd' })
  @IsString()
  @MinLength(1)
  password!: string;
}
