import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from './auth';
import { AuthorizationService } from './authorization.service';

class EnquiryUpdateDto { @IsOptional() @IsString() status?: 'NEW'|'IN_PROGRESS'|'RESOLVED'|'ARCHIVED'; @IsOptional() @IsString() assignedAdminId?: string; }
@Controller('admin/workflows') @UseGuards(AuthGuard, RolesGuard) @Roles('ADMIN')
export class AdminWorkflowsController {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService) {}
  @Get('enquiries') listEnquiries(@CurrentUser() user: any, @Query('status') status?: string) { return this.authorization.requirePermission(user.id, 'enquiries.read').then(() => this.prisma.enquiry.findMany({ where: status ? { status: status as any } : undefined, orderBy: { createdAt: 'desc' }, include: { assignedAdmin: true } })); }
  @Get('enquiries/:id') getEnquiry(@CurrentUser() user: any, @Param('id') id: string) { return this.authorization.requirePermission(user.id, 'enquiries.read').then(() => this.prisma.enquiry.findUniqueOrThrow({ where: { id }, include: { assignedAdmin: true } })); }
  @Patch('enquiries/:id') updateEnquiry(@Param('id') id: string, @Body() dto: EnquiryUpdateDto, @CurrentUser() user: any) { return this.authorization.requirePermission(user.id, 'enquiries.update').then(() => this.prisma.$transaction([this.prisma.enquiry.update({ where: { id }, data: dto as any, include: { assignedAdmin: true } }), this.prisma.auditLog.create({ data: { actorUserId: user.id, action: 'UPDATE', entity: 'Enquiry', entityId: id, metadata: dto as any } })])).then((results: any[]) => results[0]); }
  @Patch('enquiries/:id/assign/:adminId') assignEnquiry(@CurrentUser() user: any, @Param('id') id: string, @Param('adminId') adminId: string) { return this.authorization.requirePermission(user.id, 'enquiries.update').then(() => this.prisma.enquiry.update({ where: { id }, data: { assignedAdminId: adminId }, include: { assignedAdmin: true } })); }
}
