import { Body, Controller, Delete, Get, Patch, Post, Param, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from './prisma.service';
import { AuthGuard, CurrentUser } from './auth';
import { AuthorizationService } from './authorization.service';

class ProjectDto {
  @IsString() @MinLength(2) @MaxLength(160) name!: string;
  @IsString() slug!: string;
  @IsString() location!: string;
  @IsString() propertyType!: string;
  @IsString() area!: string;
  @IsString() designStyle!: string;
  @IsString() @MinLength(10) description!: string;
  @IsOptional() roomDetails?: unknown;
  @IsOptional() materials?: unknown;
  @IsOptional() furniture?: unknown;
  @IsOptional() status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  @IsOptional() coverImageUrl?: string;
  @IsOptional() @IsArray() media?: Array<{ kind: string; room?: string; url: string; altText?: string }>;
}

class ProductDto {
  @IsString() categoryId!: string; @IsString() name!: string; @IsString() sku!: string; @IsString() description!: string;
  @IsOptional() material?: string; @IsOptional() colour?: string; @IsOptional() finish?: string; @IsOptional() dimensions?: string;
  @IsOptional() availability?: string; @IsOptional() supplier?: string; @IsOptional() tags?: unknown; @IsOptional() priceCents?: number;
  @IsOptional() currency?: string; @IsOptional() status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  @IsOptional() @IsArray() images?: Array<{ url: string; altText?: string }>;
}

@Controller('admin')
@UseGuards(AuthGuard)
export class AdminController {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService) {}

  @Get('overview') async overview(@CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'projects.read');
    const [totalProjects, publishedProjects, catalogueProducts, enquiries, consultationBookings, aiDesignSessions] = await this.prisma.$transaction([
      this.prisma.project.count({ where: { companyId: context.companyId } }), this.prisma.project.count({ where: { companyId: context.companyId, status: 'PUBLISHED' } }), this.prisma.catalogueProduct.count({ where: { companyId: context.companyId } }),
      this.prisma.enquiry.count({ where: { assignedAdmin: { user: { memberships: { some: { companyId: context.companyId, status: 'ACTIVE' } } } } } }), this.prisma.consultationBooking.count({ where: { assignedAdmin: { user: { memberships: { some: { companyId: context.companyId, status: 'ACTIVE' } } } } } }), this.prisma.chatSession.count({ where: { user: { memberships: { some: { companyId: context.companyId, status: 'ACTIVE' } } } } }),
    ]);
    return { totalProjects, publishedProjects, catalogueProducts, enquiries, consultationBookings, aiDesignSessions };
  }

  @Get('projects') async projects(@CurrentUser() user: any, @Query('search') search?: string, @Query('status') status?: string, @Query('page') page = '1', @Query('pageSize') pageSize = '12') {
    const context = await this.authorization.requireContext(user.id);
    if (!context.permissions.has('projects.read') && !context.permissions.has('projects.read.assigned')) throw new ForbiddenException('Insufficient permissions');
    const take = Math.min(Math.max(Number(pageSize) || 12, 1), 50); const current = Math.max(Number(page) || 1, 1); const where: any = { companyId: context.companyId };
    if (!context.permissions.has('projects.read')) where.OR = [{ assignedDesignerUserId: user.id }, { assignments: { some: { membershipId: context.membershipId } } }];
    if (status && ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(status)) where.status = status;
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { location: { contains: search, mode: 'insensitive' } }];
    const [items, total] = await this.prisma.$transaction([this.prisma.project.findMany({ where, take, skip: (current - 1) * take, orderBy: { updatedAt: 'desc' }, include: { media: true } }), this.prisma.project.count({ where })]);
    return { items, total, page: current, pageSize: take };
  }
  @Post('projects') async createProject(@Body() dto: ProjectDto, @CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'projects.create');
    const { media, ...data } = dto as any;
    const created = await this.prisma.project.create({ data: { ...data, companyId: context.companyId, visibility: 'COMPANY', media: media?.length ? { create: media } : undefined } });
    await this.audit(user.id, 'CREATE', 'Project', created.id); return created;
  }
  @Patch('projects/:id') async updateProject(@Param('id') id: string, @Body() dto: Partial<ProjectDto>, @CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'projects.update');
    await this.prisma.project.findFirstOrThrow({ where: { id, companyId: context.companyId } });
    const { media, ...data } = dto as any;
    const updated = await this.prisma.project.update({ where: { id }, data: { ...data, media: media ? { deleteMany: {}, create: media } : undefined }, include: { media: true } });
    await this.audit(user.id, 'UPDATE', 'Project', id, { status: data.status }); return updated;
  }
  @Patch('projects/:id/publish') async publishProject(@Param('id') id: string, @Body('published') published: boolean, @CurrentUser() user: any) { const context = await this.authorization.requirePermission(user.id, 'projects.publish'); const project = await this.prisma.project.updateMany({ where: { id, companyId: context.companyId }, data: { status: published ? 'PUBLISHED' : 'DRAFT' } }); if (!project.count) throw new Error('Project not found'); const updated = await this.prisma.project.findUniqueOrThrow({ where: { id } }); await this.audit(user.id, published ? 'PUBLISH' : 'UNPUBLISH', 'Project', id); return updated; }
  @Delete('projects/:id') async deleteProject(@Param('id') id: string, @CurrentUser() user: any) { const context = await this.authorization.requirePermission(user.id, 'projects.update'); await this.prisma.project.findFirstOrThrow({ where: { id, companyId: context.companyId } }); const deleted = await this.prisma.project.delete({ where: { id } }); await this.audit(user.id, 'DELETE', 'Project', id); return { id: deleted.id, deleted: true }; }

  @Get('catalogue') async catalogue(@CurrentUser() user: any, @Query('search') search?: string, @Query('categoryId') categoryId?: string, @Query('status') status?: string, @Query('page') page = '1', @Query('pageSize') pageSize = '12') {
    const context = await this.authorization.requirePermission(user.id, 'catalogue.read');
    const take = Math.min(Math.max(Number(pageSize) || 12, 1), 50); const current = Math.max(Number(page) || 1, 1); const where: any = { companyId: context.companyId };
    if (categoryId) where.categoryId = categoryId; if (status && ['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(status)) where.status = status;
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }];
    const [items, total, categories] = await this.prisma.$transaction([this.prisma.catalogueProduct.findMany({ where, take, skip: (current - 1) * take, orderBy: { updatedAt: 'desc' }, include: { category: true, images: { orderBy: { sortOrder: 'asc' } } } }), this.prisma.catalogueProduct.count({ where }), this.prisma.catalogueCategory.findMany({ where: { OR: [{ companyId: context.companyId }, { companyId: null }] }, orderBy: { name: 'asc' } })]);
    return { items, total, categories, page: current, pageSize: take };
  }
  @Post('catalogue') async createProduct(@Body() dto: ProductDto, @CurrentUser() user: any) {
    await this.authorization.requirePermission(user.id, 'catalogue.manage');
    const context = await this.authorization.requirePermission(user.id, 'catalogue.manage');
    const { images, ...data } = dto as any; const created = await this.prisma.catalogueProduct.create({ data: { ...data, companyId: context.companyId, images: images?.length ? { create: images } : undefined }, include: { images: true, category: true } });
    await this.audit(user.id, 'CREATE', 'CatalogueProduct', created.id); return created;
  }
  @Patch('catalogue/:id') async updateProduct(@Param('id') id: string, @Body() dto: Partial<ProductDto>, @CurrentUser() user: any) {
    const context = await this.authorization.requirePermission(user.id, 'catalogue.manage');
    await this.prisma.catalogueProduct.findFirstOrThrow({ where: { id, companyId: context.companyId }, select: { id: true } });
    const { images, ...data } = dto as any; const updated = await this.prisma.catalogueProduct.update({ where: { id }, data: { ...data, images: images ? { deleteMany: {}, create: images } : undefined }, include: { images: true, category: true } });
    await this.audit(user.id, 'UPDATE', 'CatalogueProduct', id, { status: data.status }); return updated;
  }

  @Get('knowledge') async knowledge(@CurrentUser() user: any) { await this.authorization.requirePermission(user.id, 'catalogue.manage'); return this.prisma.knowledgeDocument.findMany({ orderBy: { updatedAt: 'desc' } }); }
  @Get('audit-logs') async logs(@CurrentUser() user: any) { await this.authorization.requirePermission(user.id, 'audit.read'); return this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }); }
  private audit(actorUserId: string, action: string, entity: string, entityId: string, metadata?: any) { return this.prisma.auditLog.create({ data: { actorUserId, action, entity, entityId, metadata } }); }
}
