import {
  Controller,
  Get,
  Param,
  Patch,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { toUserView } from './user-view';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../auth/types/jwt-payload';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { AuditService } from '../audit/audit.service';

// End-user management for org admins. An admin only ever sees and manages the
// users of their own organization. Users are never deleted — only activated or
// deactivated.
@ApiTags('Admin - Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OrgAdmin)
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List users in the admin’s organization' })
  async list(@CurrentUser() admin: AuthUser) {
    const rows = await this.users.listByOrg(admin.organizationId!);
    return rows.map(toUserView);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View a single user in the organization' })
  async get(@CurrentUser() admin: AuthUser, @Param('id') id: string) {
    const user = await this.users.findByIdInOrg(id, admin.organizationId!);
    return toUserView(user);
  }

  @Patch(':id/status')
  @ResponseMessage('User status updated')
  @ApiOperation({ summary: 'Activate or deactivate a user' })
  async setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const user = await this.users.setStatus(
      id,
      admin.organizationId!,
      dto.status,
    );
    await this.audit.record({
      actorId: admin.id,
      actorRole: admin.role,
      action: 'user.status_changed',
      targetType: 'user',
      targetId: user.id,
      metadata: { status: dto.status },
    });
    return toUserView(user);
  }
}
