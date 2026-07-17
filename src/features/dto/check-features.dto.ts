import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsString } from 'class-validator';

// The feature codes an end user selected on the feature screen. The response
// reports each one as Enabled/Disabled according to the organization's config.
export class CheckFeaturesDto {
  @ApiProperty({
    type: [String],
    example: ['dashboard', 'payroll', 'reports'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  features!: string[];
}
