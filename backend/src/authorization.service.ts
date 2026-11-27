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
    if (context.roleKeys.has('ADMIN') || context.permissions.has('projects.update')) return { context, project };
    if (project.assignedDesignerUserId !== userId) throw new ForbiddenException('Project is not assigned to this designer');
    return { context, project };
  }
}
