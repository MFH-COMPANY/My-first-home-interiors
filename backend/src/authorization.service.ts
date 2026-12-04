import { ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { authorizationRequestContext } from './auth';

export type AuthorizationContext = {
  companyId: string;
  membershipId: string;
  permissions: Set<string>;
  roleKeys: Set<string>;
};

export type OwnerBootstrapResult = { dryRun: boolean; companyId: string; userId: string; alreadyInitialized: boolean };

@Injectable()
export class AuthorizationService {
  constructor(private prisma: PrismaService) {}

  async getContexts(userId: string): Promise<AuthorizationContext[]> {
    const memberships = await this.prisma.staffMembership.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { company: { select: { id: true, name: true } }, assignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map(membership => {
      const permissions = new Set<string>();
      const roleKeys = new Set<string>();
      for (const assignment of membership.assignments) {
        roleKeys.add(assignment.role.key);
        for (const rolePermission of assignment.role.permissions) permissions.add(rolePermission.permission.key);
      }
      return { companyId: membership.companyId, membershipId: membership.id, permissions, roleKeys };
    });
  }

  async getContext(userId: string, requestedCompanyId?: string): Promise<AuthorizationContext | null> {
    const memberships = await this.getContexts(userId);
    if (!memberships.length) return null;
    // Never silently choose a tenant for a multi-company user. The caller must
    // explicitly select one, and the selection must be an active membership.
    const selectedCompanyId = requestedCompanyId || authorizationRequestContext.getStore()?.companyId;
    const membership = selectedCompanyId
      ? memberships.find(candidate => candidate.companyId === selectedCompanyId)
      : memberships.length === 1 ? memberships[0] : undefined;
    if (!membership) throw new ForbiddenException('Explicit company context is required');
    return membership;
  }

  async requireContext(userId: string, requestedCompanyId?: string) {
    const context = await this.getContext(userId, requestedCompanyId);
    if (!context) throw new ForbiddenException('Active company membership required');
    return context;
  }

  async requirePermission(userId: string, permission: string, requestedCompanyId?: string) {
    const context = await this.requireContext(userId, requestedCompanyId);
    if (!context.permissions.has(permission)) throw new ForbiddenException('Insufficient permissions');
    return context;
  }

  /**
   * AI Design Studio is an internal company capability. A legacy User.role or
   * a customer membership is never sufficient; the decision must come from
   * the authenticated user's active staff membership and its assignments.
   */
  async requireDesignStudioAccess(userId: string, requestedCompanyId?: string) {
    const context = await this.requireContext(userId, requestedCompanyId);
    const internalRole = [...context.roleKeys].some(role => ['OWNER', 'ADMIN', 'MANAGER'].includes(role));
    if (!internalRole || !context.permissions.has('design_studio.access')) {
      throw new ForbiddenException('AI Design Studio access denied');
    }
    return context;
  }

  async requireCompany(userId: string, companyId: string) {
    const context = await this.requireContext(userId);
    if (context.companyId !== companyId) throw new ForbiddenException('Company access denied');
    return context;
  }

  async requireProjectAccess(userId: string, projectId: string) {
    const context = await this.requireContext(userId);
    const project = await this.prisma.project.findFirst({ where: { id: projectId, companyId: context.companyId } });
    if (!project) throw new NotFoundException('Project not found');
    if (context.permissions.has('projects.update')) return { context, project };
    const assignmentStore = (this.prisma as any).projectAssignment;
    const assigned = assignmentStore ? await assignmentStore.findFirst({ where: { projectId, membershipId: context.membershipId } }) : null;
    if (project.assignedDesignerUserId !== userId && !assigned) throw new ForbiddenException('Project is not assigned to this user');
    return { context, project };
  }

  async requireAssignedProjectPermission(userId: string, projectId: string, permission: string) {
    const context = await this.requirePermission(userId, permission);
    const { project } = await this.requireProjectAccess(userId, projectId);
    return { context, project };
  }

  /** Operator-controlled, idempotent first-owner bootstrap. It never uses the legacy User.role. */
  async bootstrapOwner(operatorToken: string | undefined, userId: string, companyId: string, dryRun: boolean): Promise<OwnerBootstrapResult> {
    const configured = process.env.OWNER_BOOTSTRAP_TOKEN;
    if (!configured || !operatorToken || operatorToken !== configured) throw new UnauthorizedException('Owner bootstrap is not authorized');
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!company || !user) throw new NotFoundException('Company or verified user not found');
    const ownerRole = await this.prisma.role.findFirst({ where: { companyId: null, key: 'OWNER' }, select: { id: true } });
    if (!ownerRole) throw new NotFoundException('OWNER role has not been seeded');
    const existing = await this.prisma.userRoleAssignment.findFirst({ where: { roleId: ownerRole.id, membership: { companyId, status: 'ACTIVE' } }, select: { id: true } });
    if (existing) return { dryRun, companyId, userId, alreadyInitialized: true };
    if (dryRun) return { dryRun: true, companyId, userId, alreadyInitialized: false };
    await this.prisma.$transaction(async tx => {
      const membership = await tx.staffMembership.upsert({ where: { companyId_userId: { companyId, userId } }, update: { status: 'ACTIVE' }, create: { companyId, userId } });
      await tx.userRoleAssignment.create({ data: { membershipId: membership.id, roleId: ownerRole.id } });
      await tx.auditLog.create({ data: { actorUserId: userId, action: 'BOOTSTRAP_OWNER', entity: 'Company', entityId: companyId, metadata: { operatorControlled: true } } });
    });
    return { dryRun: false, companyId, userId, alreadyInitialized: false };
  }

  async requireEnquiryAccess(userId: string, enquiryId: string) {
    const context = await this.requirePermission(userId, 'enquiries.read');
    const enquiry = await this.prisma.enquiry.findFirst({ where: { id: enquiryId, assignedAdmin: { user: { memberships: { some: { companyId: context.companyId, status: 'ACTIVE' } } } } } });
    if (!enquiry) throw new NotFoundException('Enquiry not found');
    return { context, enquiry };
  }

  async requireBookingAccess(userId: string, bookingId: string) {
    const context = await this.requirePermission(userId, 'bookings.read');
    const booking = await this.prisma.consultationBooking.findFirst({ where: { id: bookingId, assignedAdmin: { user: { memberships: { some: { companyId: context.companyId, status: 'ACTIVE' } } } } } });
    if (!booking) throw new NotFoundException('Booking not found');
    return { context, booking };
  }

  async requireDesignSessionAccess(userId: string, sessionId: string) {
    const session = await (this.prisma as any).designSession.findFirst({ where: { id: sessionId, userId } });
    if (!session) throw new NotFoundException('Design session not found');
    return session;
  }

  async requireDesignRevisionAccess(userId: string, revisionId: string) {
    const revision = await (this.prisma as any).designRevision.findFirst({ where: { id: revisionId, session: { userId } } });
    if (!revision) throw new NotFoundException('Design revision not found');
    return revision;
  }

  async requireCustomerCompanyAccess(userId: string, companyId: string) {
    const membership = await (this.prisma as any).customerCompanyMembership.findFirst({ where: { userId, companyId, status: 'ACTIVE' } });
    if (!membership) throw new NotFoundException('Company membership not found');
    return membership;
  }
}
