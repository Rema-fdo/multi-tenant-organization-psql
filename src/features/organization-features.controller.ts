import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FeaturesService } from './features.service';
import { EnableFeaturesDto } from './dto/enable-features.dto';
import { CreateCustomFeatureDto } from './dto/create-custom-feature.dto';
import { UpdateCustomFeatureDto } from './dto/update-custom-feature.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/types/jwt-payload';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { AuditService } from '../audit/audit.service';

// Admin-only: manage features for the admin's OWN organization. This covers
// both enabling/disabling the global catalogue and full create/update/delete of
// custom features that belong only to this organization.
@ApiTags('Admin - Organization Features')
@ApiBearerAuth()
@Controller('organization/features')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OrgAdmin)
export class OrganizationFeaturesController {
  constructor(
    private readonly features: FeaturesService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the organization’s features with enabled state' })
  get(@CurrentUser() admin: AuthUser) {
    return this.features.getOrgFeatureStates(admin.organizationId!);
  }

  @Post()
  @ResponseMessage('Features updated')
  @ApiOperation({ summary: 'Set the organization’s enabled features' })
  async enable(
    @CurrentUser() admin: AuthUser,
    @Body() dto: EnableFeaturesDto,
  ) {
    const result = await this.features.setEnabledFeatures(
      admin.organizationId!,
      dto.features,
    );
    await this.audit.record({
      actorId: admin.id,
      actorRole: admin.role,
      action: 'organization.features_updated',
      targetType: 'organization',
      targetId: admin.organizationId,
      metadata: { enabled: dto.features },
    });
    return result;
  }

  // --- Custom features (visible only to this organization) -------------------

  @Post('custom')
  @ResponseMessage('Custom feature created')
  @ApiOperation({ summary: 'Create a custom feature for this organization' })
  async createCustom(
    @CurrentUser() admin: AuthUser,
    @Body() dto: CreateCustomFeatureDto,
  ) {
    const result = await this.features.createCustomFeature(
      admin.organizationId!,
      dto,
    );
    await this.audit.record({
      actorId: admin.id,
      actorRole: admin.role,
      action: 'organization.custom_feature_created',
      targetType: 'feature',
      targetId: result.id,
      metadata: { code: result.code, name: result.name },
    });
    return result;
  }

  @Patch('custom/:id')
  @ResponseMessage('Custom feature updated')
  @ApiOperation({ summary: 'Update one of this organization’s custom features' })
  async updateCustom(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCustomFeatureDto,
  ) {
    const result = await this.features.updateCustomFeature(
      admin.organizationId!,
      id,
      dto,
    );
    await this.audit.record({
      actorId: admin.id,
      actorRole: admin.role,
      action: 'organization.custom_feature_updated',
      targetType: 'feature',
      targetId: id,
      metadata: { changes: dto },
    });
    return result;
  }

  @Delete('custom/:id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Custom feature deleted')
  @ApiOperation({ summary: 'Delete one of this organization’s custom features' })
  async deleteCustom(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
  ) {
    const result = await this.features.deleteCustomFeature(
      admin.organizationId!,
      id,
    );
    await this.audit.record({
      actorId: admin.id,
      actorRole: admin.role,
      action: 'organization.custom_feature_deleted',
      targetType: 'feature',
      targetId: id,
    });
    return result;
  }
}
