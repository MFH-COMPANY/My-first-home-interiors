import { BadRequestException, Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { createHash, randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser } from './auth';
import { AuthorizationService } from './authorization.service';
import { InvitationDeliveryService } from './invitation-delivery.service';

class InviteDto { @IsEmail() email!: string; @IsIn(['MANAGER', 'VENDOR', 'SITE_ENGINEER', 'DESIGNER', 'CLIENT']) roleKey!: 'MANAGER'|'VENDOR'|'SITE_ENGINEER'|'DESIGNER'|'CLIENT'; }
class AcceptDto { @IsString() token!: string; @IsEmail() email!: string; @IsString() @MinLength(10) password!: string; }

@Controller()
export class InvitationsController {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService, private delivery: InvitationDeliveryService) {}

  @UseGuards(AuthGuard)
  @Post('company/invitations')
  async create(@CurrentUser() user: any, @Body() dto: InviteDto) {
    const context = await this.authorization.requirePermission(user.id, 'staff.invite');
    const email = dto.email.toLowerCase();
    if (process.env.NODE_ENV === 'production' && !process.env.INVITATION_NOTIFICATION_WEBHOOK_URL) throw new BadRequestException('Invitation delivery is not configured');
    const role = await this.prisma.role.findFirstOrThrow({ where: { companyId: null, key: dto.roleKey } });
    const pending = await this.prisma.invitation.findFirst({ where: { companyId: context.companyId, email, status: 'PENDING', expiresAt: { gt: new Date() } } });
    if (pending) return { id: pending.id, status: pending.status, expiresAt: pending.expiresAt };
    const rawToken = randomBytes(32).toString('base64url');
    const invitation = await this.prisma.$transaction(async tx => {
      const created = await tx.invitation.create({ data: { companyId: context.companyId, email, roleId: role.id, invitedById: user.id, tokenHash: this.hash(rawToken), expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
      await tx.auditLog.create({ data: { actorUserId: user.id, action: 'CREATE', entity: 'Invitation', entityId: created.id, metadata: { email, role: dto.roleKey } } });
      return created;
    });
    try { await this.delivery.deliver({ invitationId: invitation.id, email, companyId: context.companyId, role: dto.roleKey, token: rawToken, expiresAt: invitation.expiresAt }); }
    catch (error) { await this.prisma.invitation.update({ where: { id: invitation.id }, data: { status: 'REVOKED', revokedAt: new Date() } }); throw error; }
    return { id: invitation.id, email, role: dto.roleKey, expiresAt: invitation.expiresAt, ...(process.env.NODE_ENV === 'production' ? {} : { invitationToken: rawToken }) };
  }

  @UseGuards(AuthGuard)
  @Get('company/invitations')
  async list(@CurrentUser() user: any) { const context = await this.authorization.requirePermission(user.id, 'staff.read'); await this.prisma.invitation.updateMany({ where: { companyId: context.companyId, status: 'PENDING', expiresAt: { lte: new Date() } }, data: { status: 'EXPIRED' } }); return this.prisma.invitation.findMany({ where: { companyId: context.companyId }, orderBy: { createdAt: 'desc' }, select: { id: true, email: true, status: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true, role: { select: { key: true } } } }); }

  @UseGuards(AuthGuard)
  @Post('company/invitations/:id/revoke')
  async revoke(@CurrentUser() user: any, @Param('id') id: string) { const context = await this.authorization.requirePermission(user.id, 'staff.invite'); const invitation = await this.prisma.invitation.updateMany({ where: { id, companyId: context.companyId, status: 'PENDING' }, data: { status: 'REVOKED', revokedAt: new Date() } }); if (!invitation.count) throw new BadRequestException('Invitation is not pending'); await this.prisma.auditLog.create({ data: { actorUserId: user.id, action: 'REVOKE', entity: 'Invitation', entityId: id } }); return { id, revoked: true }; }

  @Post('invitations/accept')
  async accept(@Body() dto: AcceptDto) {
    const email = dto.email.toLowerCase();
    return this.prisma.$transaction(async tx => {
      const tokenHash = this.hash(dto.token);
      const claimed = await tx.invitation.updateMany({ where: { tokenHash, email, status: 'PENDING', expiresAt: { gt: new Date() } }, data: { status: 'ACCEPTED', acceptedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException('Invitation is invalid, expired, or already used');
      const invitation = await tx.invitation.findUniqueOrThrow({ where: { tokenHash }, include: { role: true } });
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing && !(await bcrypt.compare(dto.password, existing.passwordHash))) throw new BadRequestException('Existing account password is incorrect');
      const user = existing ?? await tx.user.create({ data: { email, passwordHash: await bcrypt.hash(dto.password, 12) } });
      const membership = await tx.staffMembership.upsert({ where: { companyId_userId: { companyId: invitation.companyId, userId: user.id } }, update: { status: 'ACTIVE' }, create: { companyId: invitation.companyId, userId: user.id } });
      await tx.userRoleAssignment.upsert({ where: { membershipId_roleId: { membershipId: membership.id, roleId: invitation.roleId } }, update: {}, create: { membershipId: membership.id, roleId: invitation.roleId } });
      await tx.invitation.update({ where: { id: invitation.id }, data: { membershipId: membership.id } });
      await tx.auditLog.create({ data: { actorUserId: user.id, action: 'ACCEPT', entity: 'Invitation', entityId: invitation.id, metadata: { role: invitation.role.key } } });
      return { accepted: true, userId: user.id, role: invitation.role.key };
    });
  }

  private hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
}
