import { ApiProperty } from '@nestjs/swagger';

// Documents the envelope every endpoint returns. Used only for Swagger; the
// runtime shape is produced by TransformInterceptor / AllExceptionsFilter.
export class ApiResponseDto<T = unknown> {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ example: 'OK' })
  message!: string;

  @ApiProperty({ nullable: true })
  data!: T | null;
}
