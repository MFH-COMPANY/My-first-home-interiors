import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export type AuthorizationContext = {
  companyId: string;
  membershipId: string;
  permissions: Set<string>;
  roleKeys: Set<string>;
};

@Injectable()
export class AuthorizationService {
  constructor(private prisma: PrismaService) {}

  async getContext(userId: string, requestedCompanyId?: string): Promise<AuthorizationContext | null> {
    const memberships = await this.prisma.staffMembership.findMany({
      where: { userId, status: 'ACTIVE' },
      include: { assignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      orderBy: { createdAt: 'asc' },
    });
    if (!memberships.length) return null;
    // Never silently choose a tenant for a multi-company user. The caller must
    // explicitly select one, and the selection must be an active membership.
    const membership = requestedCompanyId
      ? memberships.find(candidate => candidate.companyId === requestedCompanyId)
      : memberships.length === 1 ? memberships[0] : undefined;
    if (!membership) throw new ForbiddenException('Explicit company context is required');
    const permissions = new Set<string>();
    const roleKeys = new Set<string>();
    for (const assignment of membership.assignments) {
      roleKeys.add(assignment.role.key);
      for (const rolePermission of assignment.role.permissions) permissions.add(rolePermission.permission.key);
    }
    return { companyId: membership.companyId, membershipId: membership.id, permissions, roleKeys };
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
    if (project.assignedDesignerUserId !== userId) throw new ForbiddenException('Project is not assigned to this designer');
    return { context, project };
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
