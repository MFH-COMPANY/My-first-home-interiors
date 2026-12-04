import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AuthorizationService } from './authorization.service';

@Injectable()
export class DesignerWorkspaceService {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService) {}

  async get(userId: string) {
    const context = await this.authorization.requireContext(userId);
    if (!context.permissions.has('design.manage.assigned')) throw new ForbiddenException('Designer workspace access is not permitted');

    const projects = await this.prisma.deliveryProject.findMany({
      where: { companyId: context.companyId, assignments: { some: { membershipId: context.membershipId } } },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, projectNumber: true, projectName: true, projectType: true, propertyAddress: true,
        projectStatus: true, customerId: true, estimatedCompletionDate: true, updatedAt: true,
        tasks: { where: { assignedMembershipId: context.membershipId }, orderBy: { dueDate: 'asc' }, select: { id: true, title: true, description: true, status: true, dueDate: true } },
      },
    });

    const customerIds = [...new Set(projects.map(project => project.customerId))];
    const briefs = customerIds.length ? await this.prisma.designBrief.findMany({
      where: { companyId: context.companyId, customerId: { in: customerIds } },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true, customerId: true, roomType: true, dimensions: true, preferredStyle: true,
        colourPreferences: true, budgetMinCents: true, budgetMaxCents: true, requiredFurniture: true,
        requiredMaterials: true, specialRequirements: true, status: true, updatedAt: true,
        uploads: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, kind: true, mimeType: true, createdAt: true,
            analysis: {
              select: {
                id: true, status: true, roomType: true, observations: true,
                generations: {
                  orderBy: { createdAt: 'desc' },
                  select: {
                    id: true, status: true, provider: true,
                    designs: {
                      orderBy: { createdAt: 'desc' },
                      select: {
                        id: true, name: true, description: true, imageUrl: true, isConceptual: true, createdAt: true,
                        products: { select: { product: { select: { id: true, name: true, sku: true, material: true, finish: true, sellingPriceCents: true } } } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }) : [];

    const briefsByCustomer = new Map<string, typeof briefs>();
    for (const brief of briefs) briefsByCustomer.set(brief.customerId, [...(briefsByCustomer.get(brief.customerId) ?? []), brief]);
    return {
      projects: projects.map(project => ({ ...project, designBriefs: briefsByCustomer.get(project.customerId) ?? [] })),
      note: 'Design records are scoped to assigned projects and the same company/customer relationship. A direct brief-to-delivery-project foreign key is not assumed.',
    };
  }

  private async assignedProject(userId: string, projectId: string, requireUpdate = false) {
    const context = await this.authorization.requireContext(userId);
    if (requireUpdate && !context.permissions.has('projects.update')) throw new ForbiddenException('Design review is not permitted');
    if (!requireUpdate && !context.permissions.has('design.manage.assigned')) throw new ForbiddenException('Designer workspace access is not permitted');
    const project = await this.prisma.deliveryProject.findFirst({
      where: {
        id: projectId,
        companyId: context.companyId,
        ...(requireUpdate ? {} : { assignments: { some: { membershipId: context.membershipId } } }),
      },
      include: { documents: { orderBy: { createdAt: 'desc' } }, activities: { orderBy: { createdAt: 'asc' }, take: 200 }, tasks: { orderBy: { dueDate: 'asc' } } },
    });
    if (!project) throw new NotFoundException('Assigned delivery project not found');
    return { context, project };
  }

  async assertAssignedProject(userId: string, projectId: string) { await this.assignedProject(userId, projectId); return true; }

  async detail(userId: string, projectId: string) {
    const { project } = await this.assignedProject(userId, projectId);
    const briefs = await this.prisma.designBrief.findMany({
      where: { companyId: project.companyId, customerId: project.customerId }, orderBy: { updatedAt: 'desc' },
      select: { id: true, roomType: true, dimensions: true, preferredStyle: true, colourPreferences: true, requiredFurniture: true, requiredMaterials: true, specialRequirements: true, status: true, updatedAt: true },
    });
    return { ...project, designBriefs: briefs, designHistory: this.history(project.documents, project.activities) };
  }

  async submitRevision(userId: string, projectId: string, input: { name: string; storageKey: string; mimeType?: string; summary: string }) {
    if (!input.summary?.trim()) throw new BadRequestException('Revision summary is required');
    const { context, project } = await this.assignedProject(userId, projectId);
    const document = await this.prisma.projectDocument.create({ data: { projectId: project.id, name: input.name, storageKey: input.storageKey, mimeType: input.mimeType, uploadedBy: userId, isClientVisible: false } });
    await this.prisma.projectActivity.create({ data: { projectId: project.id, actorUserId: userId, action: 'DESIGN_REVISION_SUBMITTED', summary: input.summary, metadata: { revisionId: document.id, status: 'SUBMITTED_FOR_REVIEW', name: input.name } } });
    return { revisionId: document.id, status: 'SUBMITTED_FOR_REVIEW', companyId: context.companyId };
  }

  async reviewRevision(userId: string, projectId: string, revisionId: string, decision: 'CHANGES_REQUESTED' | 'APPROVED', feedback?: string) {
    const { context, project } = await this.assignedProject(userId, projectId, true);
    const document = project.documents.find(item => item.id === revisionId);
    if (!document) throw new NotFoundException('Design revision not found');
    const current = this.history(project.documents, project.activities).find(item => item.revisionId === revisionId)?.status;
    if (current !== 'SUBMITTED_FOR_REVIEW') throw new BadRequestException('Only submitted revisions can be reviewed');
    await this.prisma.projectActivity.create({ data: { projectId: project.id, actorUserId: userId, action: decision === 'APPROVED' ? 'DESIGN_REVISION_APPROVED' : 'DESIGN_CHANGES_REQUESTED', summary: feedback || decision, metadata: { revisionId, status: decision, feedback: feedback || null, reviewedByUserId: userId } } });
    return { revisionId, status: decision, reviewedByUserId: userId, companyId: context.companyId };
  }

  async finalizeRevision(userId: string, projectId: string, revisionId: string) {
    const { context, project } = await this.assignedProject(userId, projectId, true);
    const current = this.history(project.documents, project.activities).find(item => item.revisionId === revisionId)?.status;
    if (current !== 'APPROVED') throw new BadRequestException('Only approved revisions can be finalized');
    await this.prisma.projectActivity.create({ data: { projectId: project.id, actorUserId: userId, action: 'DESIGN_REVISION_FINALIZED', summary: 'Final design selected', metadata: { revisionId, status: 'FINAL_DESIGN' } } });
    return { revisionId, status: 'FINAL_DESIGN', companyId: context.companyId };
  }

  async publishRevision(userId: string, projectId: string, revisionId: string) {
    const { context, project } = await this.assignedProject(userId, projectId, true);
    if (!context.permissions.has('projects.publish')) throw new ForbiddenException('Design publication is not permitted');
    const document = project.documents.find(item => item.id === revisionId);
    if (!document) throw new NotFoundException('Design revision not found');
    const current = this.history(project.documents, project.activities).find(item => item.revisionId === revisionId)?.status;
    if (current !== 'FINAL_DESIGN') throw new BadRequestException('Only final designs can be published');
    await this.prisma.projectDocument.update({ where: { id: revisionId }, data: { isClientVisible: true } });
    await this.prisma.projectActivity.create({ data: { projectId: project.id, actorUserId: userId, action: 'DESIGN_REVISION_PUBLISHED', summary: 'Final design published to customer', metadata: { revisionId, status: 'PUBLISHED' } } });
    return { revisionId, status: 'PUBLISHED', companyId: context.companyId };
  }

  async comment(userId: string, projectId: string, comment: string, revisionId?: string) {
    const { context, project } = await this.assignedProject(userId, projectId);
    await this.prisma.projectActivity.create({ data: { projectId: project.id, actorUserId: userId, action: 'DESIGN_COMMENT_ADDED', summary: comment, metadata: { revisionId: revisionId || null, internal: true } } });
    return { projectId: project.id, revisionId: revisionId || null, internal: true, companyId: context.companyId };
  }

  async revisionStorageKey(userId: string, projectId: string, revisionId: string) {
    const { project } = await this.assignedProject(userId, projectId);
    const document = project.documents.find(item => item.id === revisionId);
    if (!document || !this.history(project.documents, project.activities).some(item => item.revisionId === revisionId)) throw new NotFoundException('Design revision not found');
    return { storageKey: document.storageKey, mimeType: document.mimeType, name: document.name };
  }

  private history(documents: any[], activities: any[]) {
    const revisions: any[] = [];
    for (const activity of activities) {
      const metadata = activity.metadata as any;
      if (!metadata?.revisionId || revisions.some(item => item.revisionId === metadata.revisionId)) continue;
      const document = documents.find(item => item.id === metadata.revisionId);
      if (document) revisions.push({ revisionId: document.id, name: document.name, mimeType: document.mimeType, createdAt: document.createdAt, isClientVisible: document.isClientVisible, status: 'UPLOADED', feedback: null });
    }
    for (const activity of activities) {
      const metadata = activity.metadata as any;
      if (!metadata?.revisionId) continue;
      const revision = revisions.find(item => item.revisionId === metadata.revisionId);
      if (revision) { revision.status = metadata.status || revision.status; if (metadata.feedback !== undefined) revision.feedback = metadata.feedback; revision.updatedAt = activity.createdAt; revision.lastActorUserId = activity.actorUserId; }
    }
    return revisions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}
