import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeaturesService } from './features.service';
import { CheckFeaturesDto } from './dto/check-features.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/types/jwt-payload';
import { ResponseMessage } from '../common/decorators/response-message.decorator';

// End-user feature screen. `GET /my/features` lists every feature with the
// organization's enabled state; `POST /my/features/check` resolves a submitted
// selection to Enabled/Disabled per feature.
@ApiTags('End User - Features')
@ApiBearerAuth()
@Controller('my/features')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.EndUser)
export class MyFeaturesController {
  constructor(private readonly features: FeaturesService) {}

  @Get()
  @ApiOperation({ summary: 'List features with this organization’s enabled state' })
  list(@CurrentUser() user: AuthUser) {
    return this.features.getOrgFeatureStates(user.organizationId!);
  }

  @Post('check')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Feature availability resolved')
  @ApiOperation({ summary: 'Resolve selected features to Enabled/Disabled' })
  check(@CurrentUser() user: AuthUser, @Body() dto: CheckFeaturesDto) {
    return this.features.check(user.organizationId!, dto.features);
  }
}
