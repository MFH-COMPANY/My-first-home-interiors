import { ForbiddenException } from '@nestjs/common';
import { DesignerWorkspaceService } from './designer-workspace.service';

describe('DesignerWorkspaceService', () => {
  it('requires the explicit designer permission', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.read.assigned']) }) };
    const prisma = { deliveryProject: { findMany: jest.fn() }, designBrief: { findMany: jest.fn() } };
    await expect(new DesignerWorkspaceService(prisma as any, authorization as any).get('designer-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.deliveryProject.findMany).not.toHaveBeenCalled();
  });

  it('scopes projects and design briefs to the active company and assigned membership', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['design.manage.assigned']) }) };
    const projects = [{ id: 'dp1', customerId: 'customer-1', tasks: [] }];
    const briefs = [{ id: 'brief-1', customerId: 'customer-1' }];
    const prisma = { deliveryProject: { findMany: jest.fn().mockResolvedValue(projects) }, designBrief: { findMany: jest.fn().mockResolvedValue(briefs) } };
    const result = await new DesignerWorkspaceService(prisma as any, authorization as any).get('designer-1');
    expect(prisma.deliveryProject.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { companyId: 'c1', assignments: { some: { membershipId: 'm1' } } } }));
    expect(prisma.designBrief.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { companyId: 'c1', customerId: { in: ['customer-1'] } } }));
    expect(result.projects[0].designBriefs).toEqual(briefs);
  });

  const assignedProject = (activities: any[] = []) => ({ id: 'dp1', companyId: 'c1', customerId: 'customer-1', documents: [{ id: 'rev-1', name: 'Kitchen v1', mimeType: 'application/pdf', createdAt: new Date(), isClientVisible: false }], activities, tasks: [] });

  it('creates immutable revisions and records submitted status', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['design.manage.assigned']) }) };
    const prisma = { deliveryProject: { findFirst: jest.fn().mockResolvedValue(assignedProject()) }, projectDocument: { create: jest.fn().mockResolvedValue({ id: 'rev-2' }) }, projectActivity: { create: jest.fn() } };
    const result = await new DesignerWorkspaceService(prisma as any, authorization as any).submitRevision('designer-1', 'dp1', { name: 'Living room v2', storageKey: 'private/rev-2', mimeType: 'application/pdf', summary: 'Updated joinery elevations' });
    expect(result.status).toBe('SUBMITTED_FOR_REVIEW');
    expect(prisma.projectDocument.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ isClientVisible: false, uploadedBy: 'designer-1' }) }));
    expect(prisma.projectActivity.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'DESIGN_REVISION_SUBMITTED', metadata: expect.objectContaining({ status: 'SUBMITTED_FOR_REVIEW' }) }) }));
  });

  it('allows manager changes requested only for submitted revisions', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'manager-1', permissions: new Set(['projects.update']) }) };
    const prisma = { deliveryProject: { findFirst: jest.fn().mockResolvedValue(assignedProject([{ actorUserId: 'designer-1', action: 'DESIGN_REVISION_SUBMITTED', createdAt: new Date(), metadata: { revisionId: 'rev-1', status: 'SUBMITTED_FOR_REVIEW' } }])) }, projectActivity: { create: jest.fn() } };
    await expect(new DesignerWorkspaceService(prisma as any, authorization as any).reviewRevision('manager-1', 'dp1', 'rev-1', 'CHANGES_REQUESTED', 'Please revise the lighting plan')).resolves.toMatchObject({ status: 'CHANGES_REQUESTED' });
    expect(prisma.projectActivity.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'DESIGN_CHANGES_REQUESTED', metadata: expect.objectContaining({ feedback: 'Please revise the lighting plan' }) }) }));
  });

  it('denies designer approval and customer publication without explicit manager permission', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['design.manage.assigned']) }) };
    const prisma = { deliveryProject: { findFirst: jest.fn().mockResolvedValue(assignedProject([{ actorUserId: 'designer-1', action: 'DESIGN_REVISION_SUBMITTED', createdAt: new Date(), metadata: { revisionId: 'rev-1', status: 'SUBMITTED_FOR_REVIEW' } }])) }, projectActivity: { create: jest.fn() }, projectDocument: { update: jest.fn() } };
    const service = new DesignerWorkspaceService(prisma as any, authorization as any);
    await expect(service.reviewRevision('designer-1', 'dp1', 'rev-1', 'APPROVED')).rejects.toThrow('Design review is not permitted');
    await expect(service.publishRevision('designer-1', 'dp1', 'rev-1')).rejects.toThrow('Design review is not permitted');
    expect(prisma.projectDocument.update).not.toHaveBeenCalled();
  });

  it('requires finalization before publication', async () => {
    const authorization = { requireContext: jest.fn().mockResolvedValue({ companyId: 'c1', membershipId: 'm1', permissions: new Set(['projects.update', 'projects.publish']) }) };
    const prisma = { deliveryProject: { findFirst: jest.fn().mockResolvedValue(assignedProject([{ actorUserId: 'manager-1', action: 'DESIGN_REVISION_APPROVED', createdAt: new Date(), metadata: { revisionId: 'rev-1', status: 'APPROVED' } }])) }, projectActivity: { create: jest.fn() }, projectDocument: { update: jest.fn() } };
    const service = new DesignerWorkspaceService(prisma as any, authorization as any);
    await expect(service.publishRevision('manager-1', 'dp1', 'rev-1')).rejects.toThrow('Only final designs can be published');
    await expect(service.finalizeRevision('manager-1', 'dp1', 'rev-1')).resolves.toMatchObject({ status: 'FINAL_DESIGN' });
  });
});
