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

  async getContext(userId: string): Promise<AuthorizationContext | null> {
    const membership = await this.prisma.staffMembership.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: { assignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      orderBy: { createdAt: 'asc' },
    });
    if (!membership) return null;
    const permissions = new Set<string>();
    const roleKeys = new Set<string>();
    for (const assignment of membership.assignments) {
      roleKeys.add(assignment.role.key);
      for (const rolePermission of assignment.role.permissions) permissions.add(rolePermission.permission.key);
    }
    return { companyId: membership.companyId, membershipId: membership.id, permissions, roleKeys };
  }

  async requireContext(userId: string) {
    const context = await this.getContext(userId);
    if (!context) throw new ForbiddenException('Active company membership required');
    return context;
  }

  async requirePermission(userId: string, permission: string) {
    const context = await this.requireContext(userId);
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
