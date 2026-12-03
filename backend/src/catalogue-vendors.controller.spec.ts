import { ForbiddenException } from '@nestjs/common';
import { CatalogueVendorsController } from './catalogue-vendors.controller';

describe('CatalogueVendorsController isolation', () => {
  const authorization: any = { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-a', permissions: new Set(['catalogue.manage', 'finance.read']) }) };
  const prisma: any = {
    catalogueProduct: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    vendorProductSubmission: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (calls: any[]) => Promise.all(calls)),
    vendorCompanyMembership: { findMany: jest.fn().mockResolvedValue([]) },
  };

  beforeEach(() => jest.clearAllMocks());

  it('scopes company catalogue reads to the authorization context', async () => {
    const controller = new CatalogueVendorsController(prisma, authorization, {} as any, {} as any);
    await controller.listProducts({ id: 'staff-a' });
    expect(prisma.catalogueProduct.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ companyId: 'company-a' }) }));
  });

  it('scopes vendor submissions to the vendor user and requested company relationships', async () => {
    prisma.vendorCompanyMembership.findMany.mockResolvedValueOnce([{ vendorId: 'vendor-a', companyId: 'company-a' }]);
    const controller = new CatalogueVendorsController(prisma, authorization, {} as any, {} as any);
    await controller.submissions({ id: 'vendor-user' }, 'company-a');
    expect(prisma.vendorProductSubmission.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { vendorId: { in: ['vendor-a'] }, companyId: { in: ['company-a'] } } }));
  });

  it('does not allow a vendor without approval permission to review a submission', async () => {
    authorization.requirePermission.mockRejectedValueOnce(new ForbiddenException('Insufficient permissions'));
    const controller = new CatalogueVendorsController(prisma, authorization, {} as any, {} as any);
    await expect(controller.review({ id: 'vendor-user' }, 'submission-a', true)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not return vendor relationships belonging to another user', async () => {
    const controller = new CatalogueVendorsController(prisma, authorization, {} as any, {} as any);
    await controller.relationships({ id: 'vendor-user' });
    expect(prisma.vendorCompanyMembership.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'vendor-user' } }));
  });
});
