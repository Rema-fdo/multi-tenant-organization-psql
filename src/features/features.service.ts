import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Feature } from './feature.entity';
import { OrganizationFeature } from './organization-feature.entity';
import { EntityStatus } from '../common/enums/status.enum';
import { OrgFeatureView, toFeatureView } from './feature-view';
import { slugify } from '../common/utils/slug';
import { CreateCustomFeatureDto } from './dto/create-custom-feature.dto';
import { UpdateCustomFeatureDto } from './dto/update-custom-feature.dto';

export interface FeatureCheckResult {
  code: string;
  name: string;
  enabled: boolean;
}

@Injectable()
export class FeaturesService {
  constructor(
    @InjectRepository(Feature)
    private readonly features: Repository<Feature>,
    @InjectRepository(OrganizationFeature)
    private readonly orgFeatures: Repository<OrganizationFeature>,
  ) {}

  // The global, predefined catalogue only (custom features excluded). Read-only.
  async listAll() {
    const rows = await this.features.find({
      where: { status: EntityStatus.Active, organizationId: IsNull() },
      order: { name: 'ASC' },
    });
    return rows.map(toFeatureView);
  }

  // Features visible to one organization: every global feature plus the
  // organization's own custom features. Custom features of OTHER organizations
  // are never returned here, which is what keeps them hidden.
  private visibleFeatures(organizationId: string) {
    return this.features.find({
      where: [
        { status: EntityStatus.Active, organizationId: IsNull() },
        { status: EntityStatus.Active, organizationId },
      ],
      order: { name: 'ASC' },
    });
  }

  // Every visible feature paired with whether it is enabled for the org.
  // Powers both the admin checkbox screen and the end-user feature screen.
  async getOrgFeatureStates(organizationId: string): Promise<OrgFeatureView[]> {
    const [features, orgRows] = await Promise.all([
      this.visibleFeatures(organizationId),
      this.orgFeatures.find({ where: { organizationId } }),
    ]);
    const enabledByFeatureId = new Map(
      orgRows.map((r) => [r.featureId, r.enabled]),
    );
    return features.map((f) => this.toOrgView(f, enabledByFeatureId.get(f.id)));
  }

  private toOrgView(feature: Feature, enabled: boolean | undefined): OrgFeatureView {
    return {
      id: feature.id,
      name: feature.name,
      code: feature.code,
      description: feature.description,
      enabled: enabled ?? false,
      custom: feature.organizationId != null,
    };
  }

  // Replace the organization's enabled set with exactly the given codes. Only
  // features visible to the org (global + its own custom) are valid.
  async setEnabledFeatures(
    organizationId: string,
    codes: string[],
  ): Promise<OrgFeatureView[]> {
    const features = await this.visibleFeatures(organizationId);
    const validCodes = new Set(features.map((f) => f.code));
    const unknown = codes.filter((c) => !validCodes.has(c));
    if (unknown.length) {
      throw new BadRequestException(`Unknown feature(s): ${unknown.join(', ')}`);
    }

    const requested = new Set(codes);
    const existing = await this.orgFeatures.find({ where: { organizationId } });
    const existingByFeatureId = new Map(existing.map((r) => [r.featureId, r]));

    const toSave: OrganizationFeature[] = [];
    for (const feature of features) {
      const shouldEnable = requested.has(feature.code);
      const row = existingByFeatureId.get(feature.id);
      if (row) {
        if (row.enabled !== shouldEnable) {
          row.enabled = shouldEnable;
          toSave.push(row);
        }
      } else {
        toSave.push(
          this.orgFeatures.create({
            organizationId,
            featureId: feature.id,
            enabled: shouldEnable,
          }),
        );
      }
    }
    if (toSave.length) await this.orgFeatures.save(toSave);
    return this.getOrgFeatureStates(organizationId);
  }

  // Resolve each requested code to Enabled/Disabled for the organization. Codes
  // are matched only against features visible to the org.
  async check(
    organizationId: string,
    codes: string[],
  ): Promise<FeatureCheckResult[]> {
    const features = await this.features.find({
      where: [
        { code: In(codes), organizationId: IsNull() },
        { code: In(codes), organizationId },
      ],
    });
    const featureByCode = new Map(features.map((f) => [f.code, f]));

    const orgRows = features.length
      ? await this.orgFeatures.find({
          where: {
            organizationId,
            featureId: In(features.map((f) => f.id)),
          },
        })
      : [];
    const enabledByFeatureId = new Map(
      orgRows.map((r) => [r.featureId, r.enabled]),
    );

    return codes.map((code) => {
      const feature = featureByCode.get(code);
      return {
        code,
        name: feature?.name ?? code,
        // Unknown/other-org feature, or one the org never enabled -> disabled.
        enabled: feature ? enabledByFeatureId.get(feature.id) ?? false : false,
      };
    });
  }

  // --- Custom features (org-scoped, created at runtime by the org admin) ------

  // Create a custom feature owned by the organization and enable it right away
  // so it shows up immediately for the org's admin and end users.
  async createCustomFeature(
    organizationId: string,
    dto: CreateCustomFeatureDto,
  ): Promise<OrgFeatureView> {
    const code = slugify(dto.code ?? dto.name);
    if (!code) {
      throw new BadRequestException(
        'A feature code could not be derived from the name.',
      );
    }

    // Reject a code that clashes with anything already visible to this org —
    // a global feature or one of the org's own custom features. (Different
    // organizations may still reuse the same code independently.)
    const clash = await this.features.findOne({
      where: [
        { code, organizationId: IsNull() },
        { code, organizationId },
      ],
    });
    if (clash) {
      throw new ConflictException(
        `A feature with code "${code}" already exists for this organization.`,
      );
    }

    const feature = await this.features.save(
      this.features.create({
        name: dto.name.trim(),
        code,
        description: dto.description?.trim() ?? '',
        organizationId,
        status: EntityStatus.Active,
      }),
    );

    await this.orgFeatures.save(
      this.orgFeatures.create({
        organizationId,
        featureId: feature.id,
        enabled: true,
      }),
    );

    return this.toOrgView(feature, true);
  }

  // Update one of the organization's own custom features. Global features and
  // other organizations' custom features are not found here, so they can never
  // be edited through this path.
  async updateCustomFeature(
    organizationId: string,
    featureId: string,
    dto: UpdateCustomFeatureDto,
  ): Promise<OrgFeatureView> {
    const feature = await this.ownCustomFeatureOrThrow(organizationId, featureId);

    if (dto.name !== undefined) feature.name = dto.name.trim();
    if (dto.description !== undefined) feature.description = dto.description.trim();
    if (dto.status !== undefined) feature.status = dto.status;

    await this.features.save(feature);

    const orgRow = await this.orgFeatures.findOne({
      where: { organizationId, featureId: feature.id },
    });
    return this.toOrgView(feature, orgRow?.enabled);
  }

  // Delete one of the organization's own custom features. Its
  // organization_features row is removed by the ON DELETE CASCADE.
  async deleteCustomFeature(
    organizationId: string,
    featureId: string,
  ): Promise<{ id: string; deleted: true }> {
    const feature = await this.ownCustomFeatureOrThrow(organizationId, featureId);
    await this.features.remove(feature);
    return { id: featureId, deleted: true };
  }

  private async ownCustomFeatureOrThrow(
    organizationId: string,
    featureId: string,
  ): Promise<Feature> {
    const feature = await this.features.findOne({ where: { id: featureId } });
    if (!feature || feature.organizationId !== organizationId) {
      throw new NotFoundException('Custom feature not found.');
    }
    return feature;
  }
}
