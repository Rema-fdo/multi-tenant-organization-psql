import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ObjectLiteral, Repository } from 'typeorm';
import { FeaturesService } from './features.service';
import { Feature } from './feature.entity';
import { OrganizationFeature } from './organization-feature.entity';
import { EntityStatus } from '../common/enums/status.enum';

type MockRepo<T extends ObjectLiteral> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const features: Feature[] = [
  {
    id: 'f1',
    code: 'dashboard',
    name: 'Dashboard',
    description: '',
    status: EntityStatus.Active,
  } as Feature,
  {
    id: 'f2',
    code: 'payroll',
    name: 'Payroll',
    description: '',
    status: EntityStatus.Active,
  } as Feature,
];

function makeService(orgRows: Partial<OrganizationFeature>[]) {
  const featureRepo: MockRepo<Feature> = {
    find: jest.fn().mockResolvedValue(features),
  };
  const orgFeatureRepo: MockRepo<OrganizationFeature> = {
    find: jest.fn().mockResolvedValue(orgRows),
    create: jest.fn((v) => v),
    save: jest.fn((v) => Promise.resolve(v)),
  };
  const service = new FeaturesService(
    featureRepo as unknown as Repository<Feature>,
    orgFeatureRepo as unknown as Repository<OrganizationFeature>,
  );
  return { service, featureRepo, orgFeatureRepo };
}

describe('FeaturesService', () => {
  describe('check', () => {
    it('resolves each requested code to the org enabled state', async () => {
      const { service } = makeService([{ featureId: 'f1', enabled: true }]);

      const result = await service.check('org-1', [
        'dashboard',
        'payroll',
        'unknown',
      ]);

      expect(result).toEqual([
        { code: 'dashboard', name: 'Dashboard', enabled: true },
        { code: 'payroll', name: 'Payroll', enabled: false },
        { code: 'unknown', name: 'unknown', enabled: false },
      ]);
    });
  });

  describe('getOrgFeatureStates', () => {
    it('merges the enabled flag onto every catalogue feature', async () => {
      const { service } = makeService([{ featureId: 'f2', enabled: true }]);

      const states = await service.getOrgFeatureStates('org-1');

      expect(states).toEqual([
        {
          id: 'f1',
          name: 'Dashboard',
          code: 'dashboard',
          description: '',
          enabled: false,
          custom: false,
        },
        {
          id: 'f2',
          name: 'Payroll',
          code: 'payroll',
          description: '',
          enabled: true,
          custom: false,
        },
      ]);
    });
  });

  describe('setEnabledFeatures', () => {
    it('rejects unknown feature codes', async () => {
      const { service } = makeService([]);

      await expect(
        service.setEnabledFeatures('org-1', ['dashboard', 'nope']),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('creates rows for features that have no org record yet', async () => {
      const { service, orgFeatureRepo } = makeService([]);

      await service.setEnabledFeatures('org-1', ['dashboard']);

      // dashboard enabled + payroll disabled => two rows created.
      expect(orgFeatureRepo.create).toHaveBeenCalledTimes(2);
      expect(orgFeatureRepo.save).toHaveBeenCalled();
    });
  });

  describe('createCustomFeature', () => {
    it('creates an org-scoped feature and enables it immediately', async () => {
      const featureRepo: MockRepo<Feature> = {
        findOne: jest.fn().mockResolvedValue(null), // no code clash
        create: jest.fn((v) => v),
        save: jest.fn((v) =>
          Promise.resolve({ id: 'new-feat', ...v } as Feature),
        ),
      };
      const orgFeatureRepo: MockRepo<OrganizationFeature> = {
        create: jest.fn((v) => v),
        save: jest.fn((v) => Promise.resolve(v)),
      };
      const service = new FeaturesService(
        featureRepo as unknown as Repository<Feature>,
        orgFeatureRepo as unknown as Repository<OrganizationFeature>,
      );

      const view = await service.createCustomFeature('org-1', {
        name: 'Culturals',
      });

      expect(featureRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'culturals', organizationId: 'org-1' }),
      );
      expect(orgFeatureRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-1',
          featureId: 'new-feat',
          enabled: true,
        }),
      );
      expect(view).toMatchObject({
        code: 'culturals',
        enabled: true,
        custom: true,
      });
    });

    it('rejects a code that clashes with an existing visible feature', async () => {
      const featureRepo: MockRepo<Feature> = {
        findOne: jest.fn().mockResolvedValue({ id: 'f1' } as Feature),
      };
      const orgFeatureRepo: MockRepo<OrganizationFeature> = {};
      const service = new FeaturesService(
        featureRepo as unknown as Repository<Feature>,
        orgFeatureRepo as unknown as Repository<OrganizationFeature>,
      );

      await expect(
        service.createCustomFeature('org-1', { name: 'Dashboard' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('updateCustomFeature / deleteCustomFeature', () => {
    it('refuses to touch a feature the org does not own', async () => {
      const featureRepo: MockRepo<Feature> = {
        // Feature belongs to a different org (or is global with null org).
        findOne: jest
          .fn()
          .mockResolvedValue({ id: 'f1', organizationId: 'other-org' } as Feature),
      };
      const orgFeatureRepo: MockRepo<OrganizationFeature> = {};
      const service = new FeaturesService(
        featureRepo as unknown as Repository<Feature>,
        orgFeatureRepo as unknown as Repository<OrganizationFeature>,
      );

      await expect(
        service.updateCustomFeature('org-1', 'f1', { name: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.deleteCustomFeature('org-1', 'f1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
