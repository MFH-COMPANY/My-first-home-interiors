import { ForbiddenException } from '@nestjs/common';
import { CompanyController } from './company.controller';

describe('CompanyController role policy', () => {
  it('prevents a Manager from assigning ADMIN', async () => {
    const authorization = { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-1', roleKeys: new Set(['MANAGER']), permissions: new Set(['roles.read']) }) };
    const prisma = { staffMembership: { findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'membership-2', userId: 'staff-2' }) }, role: { findMany: jest.fn() } };
    await expect(new CompanyController(prisma as any, authorization as any).updateRoles({ id: 'manager-1' }, 'membership-2', { roleKeys: ['ADMIN'] })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.role.findMany).not.toHaveBeenCalled();
  });

  it('prevents self-promotion and self-lockout through role and status changes', async () => {
    const authorization = { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-1', roleKeys: new Set(['ADMIN']), permissions: new Set(['roles.manage']) }) };
    const prisma = { staffMembership: { findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'membership-1', userId: 'admin-1' }) } };
    const controller = new CompanyController(prisma as any, authorization as any);
    await expect(controller.updateRoles({ id: 'admin-1' }, 'membership-1', { roleKeys: ['ADMIN'] })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.updateStatus({ id: 'admin-1' }, 'membership-1', { status: 'SUSPENDED' })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('uses the assigned-project permission instead of a designer role label', async () => {
    const authorization = { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-1', membershipId: 'membership-1', roleKeys: new Set(), permissions: new Set(['projects.read', 'projects.read.assigned']) }) };
    const prisma = { project: { findMany: jest.fn().mockResolvedValue([]) } };
    await new CompanyController(prisma as any, authorization as any).projects({ id: 'staff-1' });
    expect(prisma.project.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { companyId: 'company-1', OR: [{ assignedDesignerUserId: 'staff-1' }, { assignments: { some: { membershipId: 'membership-1' } } }] } }));
  });
});
