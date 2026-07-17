import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeaturesService } from './features.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

// The global feature catalogue. Any authenticated user may read it; nobody can
// mutate it (features are fixed, seeded data).
@ApiTags('Features')
@ApiBearerAuth()
@Controller('features')
@UseGuards(JwtAuthGuard)
export class FeaturesController {
  constructor(private readonly features: FeaturesService) {}

  @Get()
  @ApiOperation({ summary: 'List all predefined features' })
  list() {
    return this.features.listAll();
  }
}
