import { ForbiddenException } from '@nestjs/common';
import { AuthorizationService } from './authorization.service';

describe('six-role authorization matrix', () => {
  const context = (role: string, permissions: string[]) => ({
    staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: `m-${role}`, companyId: 'company-a', assignments: [{ role: { key: role, permissions: permissions.map(key => ({ permission: { key } })) } }] }]) },
  });

  test.each([
    ['OWNER', 'company.manage', true], ['MANAGER', 'procurement.approve', true], ['VENDOR', 'vendor.orders.read', true],
    ['SITE_ENGINEER', 'site.reports.write', true], ['DESIGNER', 'design.manage.assigned', true], ['CLIENT', 'client.projects.read', true],
    ['VENDOR', 'finance.read', false], ['SITE_ENGINEER', 'wage.read', false], ['DESIGNER', 'finance.read', false], ['CLIENT', 'finance.read', false],
  ])('%s has %s = %s', async (role, permission, expected) => {
    const service = new AuthorizationService(context(role, expected ? [permission] : []) as any);
    if (expected) await expect(service.requirePermission('user-1', permission)).resolves.toBeTruthy();
    else await expect(service.requirePermission('user-1', permission)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
