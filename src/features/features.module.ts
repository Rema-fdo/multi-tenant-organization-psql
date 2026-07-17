import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Feature } from './feature.entity';
import { OrganizationFeature } from './organization-feature.entity';
import { FeaturesService } from './features.service';
import { FeaturesController } from './features.controller';
import { OrganizationFeaturesController } from './organization-features.controller';
import { MyFeaturesController } from './my-features.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Feature, OrganizationFeature])],
  providers: [FeaturesService],
  controllers: [
    FeaturesController,
    OrganizationFeaturesController,
    MyFeaturesController,
  ],
  exports: [FeaturesService],
})
export class FeaturesModule {}
