import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

// Payload an org admin sends to create a custom feature for their own
// organization. `code` is optional — when omitted it is derived from the name
// (e.g. "Culturals" -> "culturals"). The feature is scoped to the admin's
// organization automatically; the client cannot target another org.
export class CreateCustomFeatureDto {
  @ApiProperty({ example: 'Culturals' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({
    example: 'culturals',
    description: 'Stable machine key; auto-derived from the name if omitted.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  code?: string;

  @ApiPropertyOptional({ example: 'Cultural events and activities' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
