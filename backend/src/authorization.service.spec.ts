import { AuthorizationService } from './authorization.service';

describe('AuthorizationService', () => {
  it('resolves permissions from active role assignments', async () => {
    const prisma: any = { staffMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'staff.read' } }, { permission: { key: 'projects.read' } }] } }] }) } };
    const service = new AuthorizationService(prisma);
    const context = await service.getContext('user-1');
    expect(context?.companyId).toBe('company-1');
    expect([...context!.permissions]).toEqual(['staff.read', 'projects.read']);
    expect(context?.roleKeys.has('MANAGER')).toBe(true);
  });

  it('returns no context for users without active membership', async () => {
    const service = new AuthorizationService({ staffMembership: { findFirst: jest.fn().mockResolvedValue(null) } } as any);
    await expect(service.getContext('customer-1')).resolves.toBeNull();
  });

  it('denies access to a project from another company', async () => {
    const prisma: any = {
      staffMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'projects.read' } }] } }] }) },
      project: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('manager-1', 'company-2-project')).rejects.toHaveProperty('status', 404);
    expect(prisma.project.findFirst).toHaveBeenCalledWith({ where: { id: 'company-2-project', companyId: 'company-1' } });
  });

  it('denies a designer access to an unassigned project', async () => {
    const prisma: any = {
      staffMembership: { findFirst: jest.fn().mockResolvedValue({ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'DESIGNER', permissions: [{ permission: { key: 'projects.read' } }] } }] }) },
      project: { findFirst: jest.fn().mockResolvedValue({ id: 'project-1', companyId: 'company-1', assignedDesignerUserId: 'designer-2' }) },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('designer-1', 'project-1')).rejects.toHaveProperty('status', 403);
  });
});
