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
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateOrganizationStatusDto } from './dto/update-organization-status.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { toOrganizationView } from './organization-view';
import { toUserView } from '../users/user-view';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/types/jwt-payload';
import { ResponseMessage } from '../common/decorators/response-message.decorator';

@ApiTags('Super Admin - Organizations')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SuperAdmin)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  @ResponseMessage('Organization created')
  @ApiOperation({ summary: 'Create an organization' })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrganizationDto,
  ) {
    const org = await this.organizations.create(dto, user.id);
    return toOrganizationView(org);
  }

  @Get()
  @ApiOperation({ summary: 'List organizations' })
  async list() {
    const orgs = await this.organizations.findAll();
    return orgs.map(toOrganizationView);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View an organization' })
  async get(@Param('id') id: string) {
    const org = await this.organizations.findByIdOrThrow(id);
    return toOrganizationView(org);
  }

  @Patch(':id')
  @ResponseMessage('Organization updated')
  @ApiOperation({ summary: 'Update an organization' })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    const org = await this.organizations.update(id, dto, user.id);
    return toOrganizationView(org);
  }

  @Patch(':id/status')
  @ResponseMessage('Organization status updated')
  @ApiOperation({ summary: 'Activate or deactivate an organization' })
  async setStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationStatusDto,
  ) {
    const org = await this.organizations.setStatus(id, dto.status, user.id);
    return toOrganizationView(org);
  }

  @Post(':id/admins')
  @ResponseMessage('Admin created; OTP sent to their email')
  @ApiOperation({ summary: 'Create an organization admin (sends onboarding OTP)' })
  async createAdmin(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateAdminDto,
  ) {
    const { admin, otp } = await this.organizations.createAdmin(id, dto, user.id);
    return {
      admin: toUserView(admin),
      otp: {
        email: otp.email,
        purpose: otp.purpose,
        expiresAt: otp.expiresAt,
        ...(otp.devCode ? { devCode: otp.devCode } : {}),
      },
    };
  }

  @Get(':id/admins')
  @ApiOperation({ summary: 'List an organization’s admins' })
  async listAdmins(@Param('id') id: string) {
    const admins = await this.organizations.listAdmins(id);
    return admins.map(toUserView);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Organization deleted')
  @ApiOperation({ summary: 'Soft-delete an organization' })
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.organizations.remove(id, user.id);
  }
}
