import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from './organization.entity';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { PublicOrganizationsController } from './public-organizations.controller';
import { UsersModule } from '../users/users.module';
import { OtpModule } from '../otp/otp.module';

@Module({
  imports: [TypeOrmModule.forFeature([Organization]), UsersModule, OtpModule],
  providers: [OrganizationsService],
  controllers: [OrganizationsController, PublicOrganizationsController],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
