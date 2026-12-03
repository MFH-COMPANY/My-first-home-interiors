import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DeliveryProjectsService } from './delivery-projects.service';

const project = (overrides: any = {}) => ({ id: 'p1', companyId: 'c1', projectStatus: 'PLANNING', assignments: [], ...overrides });

describe('DeliveryProjectsService authorization', () => {
  let prisma: any; let authorization: any; let service: DeliveryProjectsService;
  beforeEach(() => {
    prisma = {
      deliveryProject: { findFirst: jest.fn(), findFirstOrThrow: jest.fn(), findMany: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'customer-1' }) },
      staffMembership: { findFirst: jest.fn() }, deliveryProjectAssignment: { create: jest.fn() },
      projectMilestone: { create: jest.fn(), updateMany: jest.fn(), findFirstOrThrow: jest.fn() }, projectTask: { create: jest.fn() },
      projectProgressUpdate: { create: jest.fn() }, projectDocument: { create: jest.fn() }, projectActivity: { create: jest.fn() },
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
});
