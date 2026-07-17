import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from '../organizations/organization.entity';
import { User } from '../users/user.entity';
import { RoleEntity } from '../roles/role.entity';
import { Feature } from '../features/feature.entity';
import { OrganizationFeature } from '../features/organization-feature.entity';
import { Otp } from '../otp/otp.entity';
import { RefreshToken } from '../auth/refresh-token.entity';
import { AuditLog } from '../audit/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('database.url'),
        ssl: config.get<boolean>('database.ssl')
          ? { rejectUnauthorized: false }
          : false,
        entities: [
          Organization,
          User,
          RoleEntity,
          Feature,
          OrganizationFeature,
          Otp,
          RefreshToken,
          AuditLog,
        ],
        // Dev convenience: TypeORM creates/updates tables on boot. Production
        // deployments should set this to false and run the migrations in
        // src/database/migrations (see README / DEPLOYMENT.md).
        synchronize: config.get<string>('env') !== 'production',
      }),
    }),
  ],
})
export class DatabaseModule {}
