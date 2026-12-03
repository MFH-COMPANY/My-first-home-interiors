import { ForbiddenException } from '@nestjs/common';
import { AuthorizationService } from './authorization.service';

const membership = (companyId: string, roles: string[], permissions: string[], id = 'membership') => ({
  id, companyId, status: 'ACTIVE', assignments: roles.map(key => ({ role: { key, permissions: permissions.map(permission => ({ permission: { key: permission } })) } })),
});

describe('authorization service boundaries', () => {
  it('denies a foreign-company project before assignment lookup', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([membership('company-a', ['DESIGNER'], ['projects.read.assigned'])]) },
      project: { findFirst: jest.fn().mockResolvedValue(null) },
      projectAssignment: { findFirst: jest.fn() },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('designer-a', 'project-b')).rejects.toBeInstanceOf(Error);
    expect(prisma.projectAssignment.findFirst).not.toHaveBeenCalled();
  });

  it('denies an unassigned project and allows the assigned project', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([membership('company-a', ['SITE_ENGINEER'], ['projects.read.assigned'], 'm-a')]) },
      project: { findFirst: jest.fn().mockResolvedValue({ id: 'p-a', companyId: 'company-a', assignedDesignerUserId: null }) },
      projectAssignment: { findFirst: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'assignment-a' }) },
    };
    const service = new AuthorizationService(prisma);
    await expect(service.requireProjectAccess('engineer-a', 'p-a')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.requireProjectAccess('engineer-a', 'p-a')).resolves.toMatchObject({ project: { id: 'p-a' } });
  });

  it('fails closed for an ADMIN label with no assigned permissions', async () => {
    const prisma: any = { staffMembership: { findMany: jest.fn().mockResolvedValue([membership('company-a', ['ADMIN'], [])]) } };
    await expect(new AuthorizationService(prisma).requirePermission('legacy-admin', 'company.manage')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
