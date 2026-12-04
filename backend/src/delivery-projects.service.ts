import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AuthorizationContext, AuthorizationService } from './authorization.service';

const transitions: Record<string, string[]> = {
  DRAFT: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['PLANNING', 'CANCELLED'], PLANNING: ['DESIGN_IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  DESIGN_IN_PROGRESS: ['DESIGN_APPROVED', 'ON_HOLD'], DESIGN_APPROVED: ['EXECUTION_IN_PROGRESS', 'ON_HOLD'],
  EXECUTION_IN_PROGRESS: ['QUALITY_CHECK', 'ON_HOLD'], ON_HOLD: ['PLANNING', 'DESIGN_IN_PROGRESS', 'EXECUTION_IN_PROGRESS', 'CANCELLED'],
  QUALITY_CHECK: ['HANDOVER', 'EXECUTION_IN_PROGRESS'], HANDOVER: ['COMPLETED', 'QUALITY_CHECK'], COMPLETED: [], CANCELLED: [],
};

@Injectable()
export class DeliveryProjectsService {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService) {}

  private page(value: string | undefined, fallback: number, max: number) { return Math.min(Math.max(Number(value) || fallback, 1), max); }

  private async staff(userId: string, companyId?: string): Promise<AuthorizationContext> {
    return this.authorization.requireContext(userId, companyId);
  }

  private async projectFor(userId: string, id: string, action: 'read' | 'write' = 'read') {
    const context = await this.staff(userId);
    const project = await this.prisma.deliveryProject.findFirst({ where: { id, companyId: context.companyId }, include: { assignments: true } });
    if (!project) throw new NotFoundException('Delivery project not found');
    const broad = context.permissions.has('projects.read') && (action === 'read' || context.permissions.has('projects.update'));
    const assigned = project.assignments.some(a => a.membershipId === context.membershipId);
    if (!broad && !assigned) throw new ForbiddenException('Project is not assigned to this user');
    if (action === 'write' && !context.permissions.has('projects.update')) throw new ForbiddenException('Project update is not permitted');
    return { context, project, assigned };
  }

  private clientWhere(userId: string) { return { customerId: userId, projectStatus: { notIn: ['DRAFT', 'CANCELLED'] as any } }; }

  async list(userId: string, companyId?: string, page = '1', pageSize = '20') {
    const take = this.page(pageSize, 20, 50); const current = this.page(page, 1, 100000); const skip = (current - 1) * take;
    const context = await this.authorization.getContext(userId, companyId);
    const isStaff = !!context && !context!.roleKeys.has('CLIENT');
    if (isStaff && !context!.permissions.has('projects.read') && !context!.permissions.has('projects.read.assigned')) throw new ForbiddenException('Delivery project access is not permitted');
    const where: any = isStaff ? (context!.permissions.has('projects.read') ? { companyId: context!.companyId } : { companyId: context!.companyId, assignments: { some: { membershipId: context!.membershipId } } }) : this.clientWhere(userId);
    const [items, total] = await this.prisma.$transaction([this.prisma.deliveryProject.findMany({ where, skip, take, orderBy: { updatedAt: 'desc' }, select: this.listSelect(isStaff) }), this.prisma.deliveryProject.count({ where })]);
    return { items, total, page: current, pageSize: take };
  }

  private listSelect(staff: boolean) { return staff ? { id: true, companyId: true, projectNumber: true, projectName: true, projectType: true, propertyAddress: true, projectStatus: true, startDate: true, estimatedCompletionDate: true, actualCompletionDate: true, createdAt: true, updatedAt: true } : { id: true, projectNumber: true, projectName: true, projectType: true, projectStatus: true, startDate: true, estimatedCompletionDate: true, updatedAt: true }; }

  async detail(userId: string, id: string) {
    const context = await this.authorization.getContext(userId);
    if (!context || context.roleKeys.has('CLIENT')) {
      const project = await this.prisma.deliveryProject.findFirst({ where: { id, ...this.clientWhere(userId) }, select: { id: true, projectNumber: true, projectName: true, projectType: true, propertyAddress: true, projectStatus: true, startDate: true, estimatedCompletionDate: true, milestones: { where: { isPublishedToClient: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, description: true, dueDate: true, completedAt: true, sortOrder: true } }, progressUpdates: { where: { isPublishedToClient: true }, orderBy: { createdAt: 'desc' }, select: { id: true, summary: true, percentComplete: true, createdAt: true } }, documents: { where: { isClientVisible: true }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, mimeType: true, createdAt: true } } } });
      if (!project) throw new NotFoundException('Delivery project not found'); return project;
    }
    await this.projectFor(userId, id);
    return this.prisma.deliveryProject.findFirstOrThrow({ where: { id, companyId: context.companyId }, include: { assignments: { include: { membership: { include: { user: { select: { id: true, email: true, profile: { select: { name: true } } } } } } } }, milestones: { orderBy: { sortOrder: 'asc' } }, tasks: true, documents: { orderBy: { createdAt: 'desc' } }, progressUpdates: { orderBy: { createdAt: 'desc' } }, activities: { orderBy: { createdAt: 'desc' }, take: 100 } } });
  }

  async create(userId: string, dto: any) {
    const context = await this.authorization.requirePermission(userId, 'projects.create', dto.companyId);
    const customer = await this.prisma.user.findUnique({ where: { id: dto.customerId }, select: { id: true, profile: { select: { name: true } } } }); if (!customer) throw new BadRequestException('Customer not found');
    const customerMembership = await this.prisma.customerCompanyMembership.findFirst({ where: { userId: dto.customerId, companyId: context.companyId, status: 'ACTIVE' } }); if (!customerMembership) throw new BadRequestException('Customer is not an active member of this company');
    const customerName = customer.profile?.name?.trim() || 'Client';
    const projectName = dto.projectName?.trim() || `My First Home – ${customerName} – ${dto.projectType.trim()}`;
    return this.prisma.deliveryProject.create({ data: { companyId: context.companyId, projectNumber: dto.projectNumber, customerId: dto.customerId, projectName, projectType: dto.projectType, propertyAddress: dto.propertyAddress, description: dto.description, startDate: dto.startDate ? new Date(dto.startDate) : undefined, estimatedCompletionDate: dto.estimatedCompletionDate ? new Date(dto.estimatedCompletionDate) : undefined, createdBy: userId }, select: this.listSelect(true) });
  }

  async update(userId: string, id: string, dto: any) { const { project, context } = await this.projectFor(userId, id, 'write'); const data: any = {}; for (const key of ['projectName','projectType','propertyAddress','description']) if (dto[key] !== undefined) data[key] = dto[key]; for (const key of ['startDate','estimatedCompletionDate','actualCompletionDate']) if (dto[key] !== undefined) data[key] = dto[key] ? new Date(dto[key]) : null; const updated = await this.prisma.deliveryProject.update({ where: { id: project.id }, data, select: this.listSelect(true) }); await this.activity(id, userId, context.companyId, 'PROJECT_UPDATED', 'Project details updated'); return updated; }

  async assign(userId: string, id: string, membershipId: string) { const { project, context } = await this.projectFor(userId, id, 'write'); if (!context.permissions.has('staff.assign')) throw new ForbiddenException('Project assignment is not permitted'); const membership = await this.prisma.staffMembership.findFirst({ where: { id: membershipId, companyId: context.companyId, status: 'ACTIVE' } }); if (!membership) throw new NotFoundException('Staff membership not found'); const result = await this.prisma.deliveryProjectAssignment.create({ data: { projectId: project.id, membershipId, assignedByUserId: userId } }); await this.activity(id, userId, context.companyId, 'PROJECT_ASSIGNED', 'Team member assigned'); return result; }

  async milestone(userId: string, id: string, dto: any) { const { context } = await this.projectFor(userId, id, 'write'); if (dto.isPublishedToClient && !context.permissions.has('projects.publish')) throw new ForbiddenException('Publishing project milestones is not permitted'); const value = await this.prisma.projectMilestone.create({ data: { projectId: id, name: dto.name, description: dto.description, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined, sortOrder: dto.sortOrder ?? 0, isPublishedToClient: dto.isPublishedToClient ?? false } }); await this.activity(id, userId, context.companyId, 'MILESTONE_CREATED', value.name); return value; }
  async milestoneUpdate(userId: string, id: string, milestoneId: string, dto: any) { const { context } = await this.projectFor(userId, id, 'write'); if (dto.isPublishedToClient && !context.permissions.has('projects.publish')) throw new ForbiddenException('Publishing project milestones is not permitted'); const data = { name: dto.name, description: dto.description, sortOrder: dto.sortOrder, isPublishedToClient: dto.isPublishedToClient, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined, completedAt: dto.completedAt ? new Date(dto.completedAt) : undefined }; const milestone = await this.prisma.projectMilestone.updateMany({ where: { id: milestoneId, projectId: id }, data }); if (!milestone.count) throw new NotFoundException('Milestone not found'); await this.activity(id, userId, context.companyId, 'MILESTONE_UPDATED', 'Milestone updated'); return this.prisma.projectMilestone.findFirstOrThrow({ where: { id: milestoneId } }); }
  async task(userId: string, id: string, dto: any) { const { context } = await this.projectFor(userId, id, 'write'); if (dto.assignedMembershipId) { const membership = await this.prisma.staffMembership.findFirst({ where: { id: dto.assignedMembershipId, companyId: context.companyId, status: 'ACTIVE' } }); if (!membership) throw new NotFoundException('Task assignee is not an active member of this company'); } const value = await this.prisma.projectTask.create({ data: { projectId: id, milestoneId: dto.milestoneId, title: dto.title, description: dto.description, status: dto.status ?? 'TODO', assignedMembershipId: dto.assignedMembershipId, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined } }); await this.activity(id, userId, context.companyId, 'TASK_CREATED', value.title); return value; }
  async progress(userId: string, id: string, dto: any) {
    const { context } = await this.projectFor(userId, id, 'read');
    if (!context.permissions.has('site.reports.write') && !context.permissions.has('projects.update')) throw new ForbiddenException('Progress submission is not permitted');
    if (!dto.summary?.trim()) throw new BadRequestException('Progress summary is required');
    if (dto.percentComplete !== undefined && (!Number.isInteger(dto.percentComplete) || dto.percentComplete < 0 || dto.percentComplete > 100)) throw new BadRequestException('Progress percentage must be between 0 and 100');
    const value = await this.prisma.projectProgressUpdate.create({ data: { projectId: id, authorUserId: userId, summary: dto.summary.trim(), percentComplete: dto.percentComplete, isPublishedToClient: false } });
    await this.activity(id, userId, context.companyId, 'PROGRESS_SUBMITTED', dto.summary.trim());
    return value;
  }
  async publishProgress(userId: string, id: string, progressId: string) {
    const { context } = await this.projectFor(userId, id, 'write');
    if (!context.permissions.has('projects.publish')) throw new ForbiddenException('Publishing project progress is not permitted');
    const updated = await this.prisma.projectProgressUpdate.updateMany({ where: { id: progressId, projectId: id, isPublishedToClient: false }, data: { isPublishedToClient: true } });
    if (!updated.count) throw new NotFoundException('Unpublished project progress not found');
    await this.activity(id, userId, context.companyId, 'PROGRESS_PUBLISHED', 'Progress update published to customer');
    return this.prisma.projectProgressUpdate.findFirstOrThrow({ where: { id: progressId, projectId: id }, select: { id: true, summary: true, percentComplete: true, isPublishedToClient: true, createdAt: true } });
  }
  async document(userId: string, id: string, dto: any) { const { context } = await this.projectFor(userId, id, 'read'); if (!context.permissions.has('projects.update') && !context.permissions.has('design.manage.assigned') && !context.permissions.has('site.reports.write')) throw new ForbiddenException('Document access is not permitted'); const value = await this.prisma.projectDocument.create({ data: { projectId: id, name: dto.name, storageKey: dto.storageKey, mimeType: dto.mimeType, uploadedBy: userId, isClientVisible: false } }); await this.activity(id, userId, context.companyId, 'DOCUMENT_ADDED', value.name); return { id: value.id, name: value.name, mimeType: value.mimeType, createdAt: value.createdAt, isClientVisible: value.isClientVisible }; }
  async status(userId: string, id: string, next: string) { const { project, context } = await this.projectFor(userId, id, 'write'); if (!transitions[project.projectStatus]?.includes(next)) throw new BadRequestException(`Invalid project status transition from ${project.projectStatus} to ${next}`); if (!context.permissions.has('projects.update') || (next === 'COMPLETED' && !context.permissions.has('finance.approve'))) throw new ForbiddenException('Status transition is not authorized'); const value = await this.prisma.deliveryProject.update({ where: { id }, data: { projectStatus: next as any, actualCompletionDate: next === 'COMPLETED' ? new Date() : undefined }, select: this.listSelect(true) }); await this.activity(id, userId, context.companyId, 'STATUS_CHANGED', `${project.projectStatus} → ${next}`); return value; }
  async activity(projectId: string, userId: string, companyId: string, action: string, summary: string) { return this.prisma.projectActivity.create({ data: { projectId, actorUserId: userId, action, summary } }); }
}
