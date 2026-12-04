import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DeliveryProjectsService } from './delivery-projects.service';

const project = (overrides: any = {}) => ({ id: 'p1', companyId: 'c1', projectStatus: 'PLANNING', assignments: [], ...overrides });

describe('DeliveryProjectsService authorization', () => {
  let prisma: any; let authorization: any; let service: DeliveryProjectsService;
  beforeEach(() => {
    prisma = {
      deliveryProject: { findFirst: jest.fn(), findFirstOrThrow: jest.fn(), findMany: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'customer-1', profile: { name: 'Client' } }) },
      customerCompanyMembership: { findFirst: jest.fn() },
      staffMembership: { findFirst: jest.fn() }, deliveryProjectAssignment: { create: jest.fn() },
      projectMilestone: { create: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() }, projectTask: { create: jest.fn() },
      projectProgressUpdate: { create: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() }, projectDocument: { create: jest.fn() }, projectActivity: { create: jest.fn() },
      $transaction: jest.fn(async (queries: any[]) => Promise.all(queries)),
    };
    authorization = { getContext: jest.fn(), requireContext: jest.fn(), requirePermission: jest.fn() };
    service = new DeliveryProjectsService(prisma, authorization);
  });

  it('allows owner and manager company scope through projects.read', async () => {
    authorization.getContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findMany.mockResolvedValue([]); prisma.deliveryProject.count.mockResolvedValue(0);
    await expect(service.list('u1')).resolves.toEqual({ items: [], total: 0, page: 1, pageSize: 20 });
    expect(prisma.deliveryProject.findMany.mock.calls[0][0].where).toEqual({ companyId: 'c1' });
  });

  it('uses the PRD default project name when staff omit a custom name', async () => {
    authorization.requirePermission.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.create']), roleKeys: new Set(['OWNER']) });
    prisma.user.findUnique.mockResolvedValue({ id: 'customer-1', profile: { name: 'Asha Rao' } });
    prisma.customerCompanyMembership.findFirst.mockResolvedValue({ id: 'cm1' });
    prisma.deliveryProject.create.mockResolvedValue({ id: 'p1', projectName: 'My First Home – Asha Rao – 2 BHK' });

    await service.create('owner-1', { projectNumber: 'MFH-001', customerId: 'customer-1', projectType: '2 BHK', propertyAddress: 'Bengaluru' });

    expect(prisma.deliveryProject.create.mock.calls[0][0].data.projectName).toBe('My First Home – Asha Rao – 2 BHK');
  });

  it('limits an assigned designer to assigned projects', async () => {
    authorization.getContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read.assigned']), roleKeys: new Set(['DESIGNER']) });
    prisma.deliveryProject.findMany.mockResolvedValue([]); prisma.deliveryProject.count.mockResolvedValue(0);
    await service.list('u1');
    expect(prisma.deliveryProject.findMany.mock.calls[0][0].where).toEqual({ companyId: 'c1', assignments: { some: { membershipId: 'm1' } } });
  });

  it('denies an unassigned staff member and cross-company project', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm2', permissions: new Set(['projects.read.assigned']), roleKeys: new Set(['SITE_ENGINEER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project({ companyId: 'c1', assignments: [] }));
    await expect(service['projectFor']('u2', 'p1')).rejects.toBeInstanceOf(ForbiddenException);
    prisma.deliveryProject.findFirst.mockResolvedValue(null);
    await expect(service['projectFor']('u2', 'p1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('denies vendors from general delivery project access', async () => {
    authorization.getContext.mockResolvedValue({ companyId: 'c1', membershipId: 'v1', permissions: new Set(['vendor.orders.read']), roleKeys: new Set(['VENDOR']) });
    prisma.deliveryProject.findMany.mockResolvedValue([]); prisma.deliveryProject.count.mockResolvedValue(0);
    await expect(service.list('vendor-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not let assigned designers mutate project management state', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'designer-membership', permissions: new Set(['projects.read.assigned', 'design.manage.assigned']), roleKeys: new Set(['DESIGNER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project({ assignments: [{ membershipId: 'designer-membership' }] }));

    await expect(service.update('designer-1', 'p1', { projectName: 'Changed' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.task('designer-1', 'p1', { title: 'Changed' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.status('designer-1', 'p1', 'EXECUTION_IN_PROGRESS')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires publish permission before exposing a milestone to clients', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'manager-membership', permissions: new Set(['projects.read', 'projects.update']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project());

    await expect(service.milestone('manager-1', 'p1', { name: 'Approved design', isPublishedToClient: true })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.projectMilestone.create).not.toHaveBeenCalled();
  });

  it('rejects invalid status transitions and unauthorized assignment', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read', 'projects.update']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project({ projectStatus: 'DRAFT' }));
    await expect(service.status('u1', 'p1', 'COMPLETED')).rejects.toThrow('Invalid project status transition');
    await expect(service.assign('u1', 'p1', 'm2')).rejects.toThrow('Project assignment is not permitted');
  });

  it('requires assignment authority and same-company membership', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read', 'projects.update', 'staff.assign']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project()); prisma.staffMembership.findFirst.mockResolvedValue(null);
    await expect(service.assign('u1', 'p1', 'other-company-member')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a task assignee outside the active company membership', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read', 'projects.update']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project());
    prisma.staffMembership.findFirst.mockResolvedValue(null);

    await expect(service.task('u1', 'p1', { title: 'Install', assignedMembershipId: 'other-company-member' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.projectTask.create).not.toHaveBeenCalled();
  });

  it('clients only receive owned confirmed data that is published', async () => {
    authorization.getContext.mockResolvedValue(null);
    prisma.deliveryProject.findFirst.mockResolvedValue({ id: 'p1', projectName: 'Owned home', milestones: [], progressUpdates: [], documents: [] });
    await expect(service.detail('customer-1', 'p1')).resolves.toMatchObject({ id: 'p1', milestones: [], progressUpdates: [], documents: [] });
    expect(prisma.deliveryProject.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', customerId: 'customer-1', projectStatus: { notIn: ['DRAFT', 'CANCELLED'] } });
  });

  it('does not allow assigned staff to publish progress or documents implicitly', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['site.reports.write']), roleKeys: new Set(['SITE_ENGINEER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project({ assignments: [{ membershipId: 'm1' }] }));
    prisma.projectProgressUpdate.create.mockResolvedValue({ id: 'progress-1', isPublishedToClient: false });
    await service.progress('u1', 'p1', { summary: 'Site work started' });
    expect(prisma.projectProgressUpdate.create.mock.calls[0][0].data.isPublishedToClient).toBe(false);
    prisma.projectDocument.create.mockResolvedValue({ id: 'doc-1', name: 'scope', mimeType: 'text/plain', createdAt: new Date(), isClientVisible: false });
    await service.document('u1', 'p1', { name: 'scope', storageKey: 'scope.txt' });
    expect(prisma.projectDocument.create.mock.calls[0][0].data.isClientVisible).toBe(false);
  });

  it('requires an authorised manager to publish an unpublished progress update', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'manager-1', permissions: new Set(['projects.read', 'projects.update']), roleKeys: new Set(['MANAGER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project());
    await expect(service.publishProgress('manager-1', 'p1', 'progress-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.projectProgressUpdate.updateMany).not.toHaveBeenCalled();

    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'manager-1', permissions: new Set(['projects.read', 'projects.update', 'projects.publish']), roleKeys: new Set(['MANAGER']) });
    prisma.projectProgressUpdate.updateMany.mockResolvedValue({ count: 1 });
    prisma.projectProgressUpdate.findFirstOrThrow.mockResolvedValue({ id: 'progress-1', isPublishedToClient: true });
    await expect(service.publishProgress('manager-1', 'p1', 'progress-1')).resolves.toMatchObject({ isPublishedToClient: true });
    expect(prisma.projectProgressUpdate.updateMany).toHaveBeenCalledWith({ where: { id: 'progress-1', projectId: 'p1', isPublishedToClient: false }, data: { isPublishedToClient: true } });
  });

  it('rejects malformed progress submissions before persistence', async () => {
    authorization.requireContext.mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['site.reports.write']), roleKeys: new Set(['SITE_ENGINEER']) });
    prisma.deliveryProject.findFirst.mockResolvedValue(project({ assignments: [{ membershipId: 'm1' }] }));
    await expect(service.progress('u1', 'p1', { summary: ' ', percentComplete: 101 })).rejects.toThrow('Progress summary is required');
    await expect(service.progress('u1', 'p1', { summary: 'Work', percentComplete: 101 })).rejects.toThrow('Progress percentage must be between 0 and 100');
    expect(prisma.projectProgressUpdate.create).not.toHaveBeenCalled();
  });
});
