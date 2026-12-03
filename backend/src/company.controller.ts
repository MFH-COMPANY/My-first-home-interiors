import { Body, Controller, ForbiddenException, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser } from './auth';
import { AuthorizationService } from './authorization.service';

class CompanyUpdateDto { @IsOptional() @IsString() @MaxLength(200) name?: string; }
class StatusDto { @IsIn(['ACTIVE', 'SUSPENDED', 'REMOVED']) status!: 'ACTIVE'|'SUSPENDED'|'REMOVED'; }
class RolesDto { @IsArray() @IsString({ each: true }) roleKeys!: string[]; }

@Controller('company')
@UseGuards(AuthGuard)
export class CompanyController {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService) {}

  @Get()
  async get(@CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'company.read');
    return this.prisma.company.findUniqueOrThrow({ where: { id: context.companyId } });
  }

  @Patch()
  async update(@CurrentUser() user: any, @Body() dto: CompanyUpdateDto) {
    const context = await this.authorization.requirePermission(user.id, 'company.update');
    return this.prisma.$transaction(async tx => {
      const company = await tx.company.update({ where: { id: context.companyId }, data: dto });
      await tx.auditLog.create({ data: { actorUserId: user.id, action: 'UPDATE', entity: 'Company', entityId: company.id, metadata: dto as any } });
      return company;
    });
  }

  @Get('staff')
  async staff(@CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'staff.read');
    return this.prisma.staffMembership.findMany({
      where: { companyId: context.companyId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        companyId: true,
        userId: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, email: true, role: true, createdAt: true, profile: { select: { name: true, phone: true, location: true } }, admin: { select: { id: true, displayName: true } } } },
        assignments: { select: { id: true, createdAt: true, role: { select: { id: true, key: true, name: true, companyId: true } } } },
      },
    });
  }

  @Patch('staff/:membershipId/status')
  async updateStatus(@CurrentUser() user: any, @Param('membershipId') membershipId: string, @Body() dto: StatusDto) {
    const context = await this.authorization.requirePermission(user.id, 'staff.suspend');
    const membership = await this.prisma.staffMembership.findFirstOrThrow({ where: { id: membershipId, companyId: context.companyId } });
    if (membership.userId === user.id && dto.status !== 'ACTIVE') throw new ForbiddenException('You cannot suspend or remove your own membership');
    const updated = await this.prisma.staffMembership.update({ where: { id: membership.id }, data: { status: dto.status } });
    await this.prisma.auditLog.create({ data: { actorUserId: user.id, action: 'STATUS_CHANGE', entity: 'StaffMembership', entityId: membership.id, metadata: dto as any } });
    return updated;
  }

  @Patch('staff/:membershipId/roles')
  async updateRoles(@CurrentUser() user: any, @Param('membershipId') membershipId: string, @Body() dto: RolesDto) {
    const context = await this.authorization.requirePermission(user.id, 'staff.role.assign');
    const membership = await this.prisma.staffMembership.findFirstOrThrow({ where: { id: membershipId, companyId: context.companyId } });
    if (membership.userId === user.id) throw new ForbiddenException('You cannot change your own roles');
    const requestedKeys = [...new Set(dto.roleKeys)];
    if (!requestedKeys.length) throw new ForbiddenException('At least one staff role is required');
    if (requestedKeys.includes('ADMIN') && !context.roleKeys.has('OWNER') && !context.roleKeys.has('ADMIN')) throw new ForbiddenException('Only an Owner or explicitly assigned Administrator may assign administrator authority');
    if (requestedKeys.includes('OWNER') && !context.roleKeys.has('OWNER') && !context.roleKeys.has('ADMIN')) throw new ForbiddenException('Only an Owner or explicitly assigned Administrator may assign the Owner role');
    const roles = await this.prisma.role.findMany({ where: { key: { in: requestedKeys }, OR: [{ companyId: null }, { companyId: context.companyId }] } });
    if (roles.length !== requestedKeys.length || roles.some(role => !['ADMIN', 'OWNER', 'MANAGER', 'VENDOR', 'SITE_ENGINEER', 'DESIGNER', 'CLIENT'].includes(role.key))) throw new ForbiddenException('One or more roles are not assignable');
    const assignments = await this.prisma.$transaction(async tx => {
      await tx.userRoleAssignment.deleteMany({ where: { membershipId: membership.id } });
      for (const role of roles) await tx.userRoleAssignment.create({ data: { membershipId: membership.id, roleId: role.id } });
      await tx.auditLog.create({ data: { actorUserId: user.id, action: 'ROLE_CHANGE', entity: 'StaffMembership', entityId: membership.id, metadata: { roleKeys: requestedKeys } } });
      return tx.userRoleAssignment.findMany({ where: { membershipId: membership.id }, include: { role: true } });
    });
    return assignments;
  }

  @Get('roles')
  async roles(@CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'roles.read');
    return this.prisma.role.findMany({ where: { OR: [{ companyId: null }, { companyId: context.companyId }] }, include: { permissions: { include: { permission: true } } }, orderBy: { key: 'asc' } });
  }

  @Get('permissions')
  async permissions(@CurrentUser() user: any) { await this.authorization.requirePermission(user.id, 'permissions.read'); return this.prisma.permission.findMany({ orderBy: { key: 'asc' } }); }

  @Get('projects')
  async projects(@CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'projects.read');
    const where = context.permissions.has('projects.read.assigned') && !context.permissions.has('projects.update')
      ? { companyId: context.companyId, OR: [{ assignedDesignerUserId: user.id }, { assignments: { some: { membershipId: context.membershipId } } }] }
      : { companyId: context.companyId };
    return this.prisma.project.findMany({ where, orderBy: { updatedAt: 'desc' }, include: { media: true, services: true } });
  }
}
