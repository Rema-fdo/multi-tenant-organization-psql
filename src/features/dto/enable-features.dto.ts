import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsString } from 'class-validator';

// The full set of feature codes the organization should have enabled. Codes not
// in this list are disabled — so submitting the admin's checkbox selection is a
// complete replace, not an incremental add.
export class EnableFeaturesDto {
  @ApiProperty({
    type: [String],
    example: ['dashboard', 'attendance', 'leave'],
    description: 'Feature codes to enable; all others are disabled.',
  })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  features!: string[];
}
