import { ForbiddenException } from '@nestjs/common';
import { AuthorizationService } from './authorization.service';

const prismaFor = (role: string, permissions: string[], companyId = 'company-a') => ({
  staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: `membership-${companyId}`, companyId, status: 'ACTIVE', assignments: [{ role: { key: role, permissions: permissions.map(key => ({ permission: { key } })) } }] }]) },
}) as any;

describe('AI Design Studio authorization', () => {
  it.each(['OWNER', 'ADMIN'])('%s can access with the assigned permission', async role => {
    await expect(new AuthorizationService(prismaFor(role, ['design_studio.access'])).requireDesignStudioAccess('user-1', 'company-a')).resolves.toMatchObject({ companyId: 'company-a' });
  });

  it('allows a Manager only with explicit design_studio.access', async () => {
    await expect(new AuthorizationService(prismaFor('MANAGER', [])).requireDesignStudioAccess('manager-1', 'company-a')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(new AuthorizationService(prismaFor('MANAGER', ['design_studio.access'])).requireDesignStudioAccess('manager-1', 'company-a')).resolves.toBeTruthy();
  });

  it.each(['CUSTOMER', 'CLIENT', 'VENDOR', 'SITE_ENGINEER', 'DESIGNER'])('denies %s even if a legacy role label or permission is present', async role => {
    await expect(new AuthorizationService(prismaFor(role, ['design_studio.access'])).requireDesignStudioAccess('user-1', 'company-a')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies cross-company permission escalation', async () => {
    const service = new AuthorizationService(prismaFor('MANAGER', ['design_studio.access'], 'company-a'));
    await expect(service.requireDesignStudioAccess('manager-1', 'company-b')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed for a customer with no staff membership', async () => {
    const prisma: any = { staffMembership: { findMany: jest.fn().mockResolvedValue([]) } };
    await expect(new AuthorizationService(prisma).requireDesignStudioAccess('customer-1', 'company-a')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
