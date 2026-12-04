import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AuthorizationService } from './authorization.service';
import { AiService } from './ai.service';

export type QuoteLineInput = { productId: string; quantity: number; wastageBps?: number; unit?: string; assumptions?: unknown };
export type ChargeInput = { labourCents?: number; installationCents?: number; transportationCents?: number; taxBps?: number; contingencyBps?: number; marginBps?: number };
export type PackageInput = ChargeInput & { name: string; description?: string; lines: QuoteLineInput[]; includedServices?: string[]; exclusions?: string[]; assumptions?: string[] };

export function calculatePackage(lines: Array<{ quantity: number; unitPriceCents: number; wastageBps: number }>, charges: ChargeInput) {
  for (const charge of [charges.labourCents, charges.installationCents, charges.transportationCents]) if (charge !== undefined && (!Number.isSafeInteger(charge) || charge < 0)) throw new BadRequestException('Invalid charge');
  for (const rate of [charges.taxBps, charges.contingencyBps, charges.marginBps]) if (rate !== undefined && (!Number.isSafeInteger(rate) || rate < 0 || rate > 10000)) throw new BadRequestException('Invalid percentage');
  const subtotalCents = lines.reduce((sum, line) => {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || !Number.isSafeInteger(line.unitPriceCents) || line.unitPriceCents < 0 || !Number.isSafeInteger(line.wastageBps) || line.wastageBps < 0 || line.wastageBps > 10000) throw new BadRequestException('Invalid quantity, price or wastage');
    const adjustedQuantity = Math.ceil(line.quantity * (10000 + line.wastageBps) / 10000);
    return sum + adjustedQuantity * line.unitPriceCents;
  }, 0);
  const labourCents = charges.labourCents ?? 0;
  const installationCents = charges.installationCents ?? 0;
  const transportationCents = charges.transportationCents ?? 0;
  const taxableBase = subtotalCents + labourCents + installationCents + transportationCents;
  const taxCents = Math.round(taxableBase * (charges.taxBps ?? 0) / 10000);
  const contingencyCents = Math.round(taxableBase * (charges.contingencyBps ?? 0) / 10000);
  const marginBase = taxableBase + taxCents + contingencyCents;
  const marginCents = Math.round(marginBase * (charges.marginBps ?? 0) / 10000);
  return { subtotalCents, labourCents, installationCents, transportationCents, taxCents, contingencyCents, marginCents, totalCents: marginBase + marginCents };
}

@Injectable()
export class QuotationService {
  constructor(private prisma: PrismaService, private authorization: AuthorizationService, private ai: AiService) {}

  async createBrief(userId: string, dto: any) {
    const membership = await this.prisma.customerCompanyMembership.findFirst({ where: { userId, companyId: dto.companyId, status: 'ACTIVE' } });
    if (!membership) throw new ForbiddenException('Active customer company membership required');
    const uploadIds = Array.isArray(dto.uploadIds) ? dto.uploadIds : [];
    const uploads = await this.prisma.roomUpload.findMany({ where: { id: { in: uploadIds }, userId }, select: { id: true } });
    if (uploads.length !== uploadIds.length) throw new BadRequestException('All room uploads must belong to the customer');
    return this.prisma.$transaction(async tx => {
      const brief = await tx.designBrief.create({ data: { companyId: dto.companyId, customerId: userId, roomType: dto.roomType, dimensions: dto.dimensions, preferredStyle: dto.preferredStyle, colourPreferences: dto.colourPreferences, budgetMinCents: dto.budgetMinCents, budgetMaxCents: dto.budgetMaxCents, requiredFurniture: dto.requiredFurniture, requiredMaterials: dto.requiredMaterials, specialRequirements: dto.specialRequirements, location: dto.location, projectDetails: dto.projectDetails } });
      if (uploadIds.length) await tx.roomUpload.updateMany({ where: { id: { in: uploadIds }, userId }, data: { briefId: brief.id } });
      await tx.auditLog.create({ data: { actorUserId: userId, action: 'CREATE', entity: 'DesignBrief', entityId: brief.id, metadata: { companyId: dto.companyId } } });
      return brief;
    });
  }

  async analyzeBrief(userId: string, briefId: string) {
    const brief = await this.prisma.designBrief.findFirst({ where: { id: briefId, customerId: userId }, include: { uploads: true } });
    if (!brief) throw new NotFoundException('Design brief not found');
    if (!brief.uploads.length) throw new BadRequestException('At least one room image or video is required for analysis');
    const missing = [!brief.dimensions && 'verified room dimensions', !brief.preferredStyle && 'preferred design style', !brief.budgetMaxCents && 'budget ceiling'].filter(Boolean);
    let aiText = 'Analysis is pending human review.';
    try { aiText = (await this.ai.respond([{ role: 'user', content: `Analyze this interior design brief. Do not infer exact measurements. Identify room type, visible elements, suitable styles, likely furniture/material needs, missing information, assumptions and uncertainty. Brief: ${JSON.stringify(brief)}` }])).text; } catch { /* AI availability must not corrupt ownership or financial state. */ }
    const upload = brief.uploads[0];
    return this.prisma.roomAnalysis.upsert({ where: { roomUploadId: upload.id }, create: { roomUploadId: upload.id, briefId, status: 'COMPLETED', roomType: brief.roomType, observations: { narrative: aiText, requirements: { furniture: brief.requiredFurniture, materials: brief.requiredMaterials } }, uncertainty: { missing, measurementWarning: 'Images and AI analysis do not provide exact measurements; verify dimensions before quotation.' } }, update: { briefId, status: 'COMPLETED', roomType: brief.roomType, observations: { narrative: aiText, requirements: { furniture: brief.requiredFurniture, materials: brief.requiredMaterials } }, uncertainty: { missing, measurementWarning: 'Images and AI analysis do not provide exact measurements; verify dimensions before quotation.' } } });
  }

  private async staffContext(userId: string, permission: string, companyId?: string) { return this.authorization.requirePermission(userId, permission, companyId); }

  async createQuotation(userId: string, dto: { briefId: string; packages: PackageInput[]; expiresAt?: string }) {
    if (!dto.packages || dto.packages.length !== 3) throw new BadRequestException('Exactly Standard, Premium and Luxury packages are required');
    const brief = await this.prisma.designBrief.findUnique({ where: { id: dto.briefId }, include: { customer: { select: { id: true } } } });
    if (!brief) throw new NotFoundException('Design brief not found');
    const context = await this.staffContext(userId, 'quotation.create', brief.companyId);
    const names = new Set(dto.packages.map(p => p.name));
    if (names.size !== 3 || !['Standard', 'Premium', 'Luxury'].every(name => names.has(name))) throw new BadRequestException('Packages must be Standard, Premium and Luxury');
    const productIds = [...new Set(dto.packages.flatMap(p => p.lines.map(line => line.productId)))];
    const products = await this.prisma.catalogueProduct.findMany({ where: { id: { in: productIds }, status: 'PUBLISHED', visibility: { in: ['COMPANY_ONLY', 'PUBLIC'] }, OR: [{ companyId: brief.companyId }, { companyId: null }] }, include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } });
    if (products.length !== productIds.length) throw new BadRequestException('Every recommendation must reference an approved company catalogue product');
    if (products.some(p => p.sellingPriceCents === null && p.priceCents === null)) throw new BadRequestException('Quotation has missing or unverified catalogue prices');
    const productMap = new Map(products.map(p => [p.id, p]));
    const prepared = dto.packages.map(pkg => {
      const resolved = pkg.lines.map(line => { const p = productMap.get(line.productId)!; const price = p.sellingPriceCents ?? p.priceCents; if (price === null) throw new BadRequestException('Missing price'); return { ...line, product: p, price, wastageBps: line.wastageBps ?? 0 }; });
      const totals = calculatePackage(resolved.map(x => ({ quantity: x.quantity, unitPriceCents: x.price, wastageBps: x.wastageBps })), pkg);
      return { pkg, resolved, totals };
    });
    const totalCents = prepared.find(p => p.pkg.name === 'Standard')!.totals.totalCents;
    return this.prisma.$transaction(async tx => {
      const quote = await tx.quotation.create({ data: { companyId: context.companyId, briefId: brief.id, customerId: brief.customerId, createdByUserId: userId, status: 'DRAFT', totalCents, expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined } });
      const priceStatus = prepared.some(x => x.resolved.some(line => !line.product.priceVerifiedAt)) ? 'UNVERIFIED' : 'VERIFIED';
      const version = await tx.quotationVersion.create({ data: { quotationId: quote.id, version: 1, priceStatus, subtotalCents: prepared[0].totals.subtotalCents, labourCents: prepared[0].totals.labourCents, installationCents: prepared[0].totals.installationCents, transportationCents: prepared[0].totals.transportationCents, taxCents: prepared[0].totals.taxCents, contingencyCents: prepared[0].totals.contingencyCents, marginCents: prepared[0].totals.marginCents, totalCents, inputs: dto as any, assumptions: { measurementVerificationRequired: true, packageTotals: prepared.map(x => ({ name: x.pkg.name, ...x.totals })) }, packages: { create: prepared.map(x => ({ name: x.pkg.name, description: x.pkg.description ?? '', includedServices: x.pkg.includedServices ?? [], exclusions: x.pkg.exclusions ?? [], assumptions: x.pkg.assumptions ?? [], ...x.totals, lines: { create: x.resolved.map(line => ({ productId: line.productId, description: line.product.name, quantity: line.quantity, unit: line.unit ?? 'unit', unitPriceCents: line.price, wastageBps: line.wastageBps, extendedCents: Math.ceil(line.quantity * (10000 + line.wastageBps) / 10000) * line.price, priceSource: line.product.priceVerifiedAt ? 'CatalogueProduct.sellingPriceCents' : 'UNVERIFIED', priceVerifiedAt: line.product.priceVerifiedAt, assumptions: line.assumptions as any })) } })) } } });
      await tx.auditLog.create({ data: { actorUserId: userId, action: 'CREATE', entity: 'Quotation', entityId: quote.id, metadata: { companyId: context.companyId, versionId: version.id, calculationVersion: 'v1' } } });
      return tx.quotation.findUniqueOrThrow({ where: { id: quote.id }, include: { versions: { include: { packages: { include: { lines: { include: { product: { include: { images: true } } } } } } } } } });
    });
  }

  async submit(userId: string, id: string) { const q = await this.prisma.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Quotation not found'); await this.staffContext(userId, 'quotation.create', q.companyId); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(q.status)) throw new BadRequestException('Only draft quotations can be submitted'); return this.prisma.quotation.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } }); }

  async listForStaff(userId: string) { const context = await this.staffContext(userId, 'quotation.read'); return this.prisma.quotation.findMany({ where: { companyId: context.companyId }, orderBy: { updatedAt: 'desc' }, include: { brief: { select: { roomType: true, customerId: true } }, versions: { orderBy: { version: 'desc' }, take: 1, include: { packages: { include: { lines: true } } } }, reviewEvents: { orderBy: { createdAt: 'desc' }, take: 20 } } }); }

  async requestChanges(userId: string, id: string, note?: string) { const q = await this.prisma.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Quotation not found'); await this.staffContext(userId, 'quotation.read', q.companyId); if (!['PENDING_APPROVAL', 'APPROVED'].includes(q.status)) throw new BadRequestException('Quotation cannot be sent for changes'); return this.prisma.$transaction([this.prisma.quotation.update({ where: { id }, data: { status: 'CHANGES_REQUESTED' } }), this.prisma.quotationReviewEvent.create({ data: { quotationId: id, actorUserId: userId, action: 'REQUEST_CHANGES', note } }), this.prisma.auditLog.create({ data: { actorUserId: userId, action: 'REQUEST_CHANGES', entity: 'Quotation', entityId: id, metadata: { note } } })]); }

  async approve(userId: string, id: string) { const q = await this.prisma.quotation.findUnique({ where: { id }, include: { versions: true } }); if (!q) throw new NotFoundException('Quotation not found'); await this.staffContext(userId, 'quotation.approve', q.companyId); if (q.status !== 'PENDING_APPROVAL') throw new BadRequestException('Quotation is not pending approval'); const v = q.versions.find(x => x.version === q.currentVersion)!; if (!v || v.priceStatus !== 'VERIFIED') throw new BadRequestException('All catalogue prices must be explicitly verified before approval'); return this.prisma.$transaction([this.prisma.quotation.update({ where: { id }, data: { status: 'APPROVED', approvedByUserId: userId, publishedAt: new Date() } }), this.prisma.quotationVersion.update({ where: { id: v.id }, data: { status: 'APPROVED', approvedAt: new Date(), approvedByUserId: userId } }), this.prisma.auditLog.create({ data: { actorUserId: userId, action: 'APPROVE', entity: 'Quotation', entityId: id } })]); }

  async reject(userId: string, id: string) { const q = await this.prisma.quotation.findUnique({ where: { id } }); if (!q) throw new NotFoundException('Quotation not found'); await this.staffContext(userId, 'quotation.approve', q.companyId); if (q.status !== 'PENDING_APPROVAL') throw new BadRequestException('Quotation is not pending approval'); return this.prisma.$transaction([this.prisma.quotation.update({ where: { id }, data: { status: 'REJECTED' } }), this.prisma.quotationReviewEvent.create({ data: { quotationId: id, actorUserId: userId, action: 'REJECT' } }), this.prisma.auditLog.create({ data: { actorUserId: userId, action: 'REJECT', entity: 'Quotation', entityId: id } })]); }

  async customerList(userId: string) {
    return this.prisma.quotation.findMany({
      where: { customerId: userId, status: 'APPROVED' },
      orderBy: { updatedAt: 'desc' },
      include: {
        versions: {
          where: { status: 'APPROVED' },
          include: {
            packages: {
              include: {
                lines: {
                  include: {
                    product: { select: { id: true, name: true, sku: true, description: true, material: true, dimensions: true, specifications: true, images: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  async accept(userId: string, id: string) {
    const q = await this.prisma.quotation.findFirst({ where: { id, customerId: userId }, include: { brief: true, versions: { where: { status: 'APPROVED' }, include: { packages: { include: { lines: true } } } }, acceptances: true } });
    if (!q) throw new NotFoundException('Approved quotation not found');
    if (q.status !== 'APPROVED' || !q.versions.some(v => v.version === q.currentVersion) || (q.expiresAt && q.expiresAt < new Date())) throw new BadRequestException('Quotation is not currently acceptable');
    const existing = q.acceptances[0]; if (existing) return this.prisma.deliveryProject.findFirstOrThrow({ where: { quotationAcceptanceId: existing.id } });
    const version = q.versions.find(v => v.version === q.currentVersion)!;
    return this.prisma.$transaction(async tx => {
      const acceptance = await tx.quotationAcceptance.create({ data: { quotationId: q.id, versionId: version.id, customerId: userId } });
      const number = `D-${new Date().getFullYear()}-${q.id.slice(-8).toUpperCase()}`;
      const snapshot = { quotationId: q.id, versionId: version.id, version: version.version, packages: version.packages.map(pkg => ({ name: pkg.name, description: pkg.description, totalCents: pkg.totalCents, lines: pkg.lines.map(line => ({ productId: line.productId, description: line.description, quantity: line.quantity, unit: line.unit, unitPriceCents: line.unitPriceCents, extendedCents: line.extendedCents, wastageBps: line.wastageBps })) })) };
      const project = await tx.deliveryProject.create({ data: { companyId: q.companyId, customerId: userId, createdBy: q.createdByUserId, projectNumber: number, projectName: `${q.brief?.roomType ?? 'Interior'} project`, projectType: q.brief?.roomType ?? 'Interior', propertyAddress: q.brief?.location ?? 'To be confirmed', description: `Created from accepted quotation ${q.id}`, acceptedQuotationId: q.id, quotationAcceptanceId: acceptance.id, acceptedQuotationSnapshot: snapshot, projectStatus: 'CONFIRMED', milestones: { create: [{ name: 'Design confirmation', description: 'Confirm approved design and verified dimensions', sortOrder: 1 }, { name: 'Procurement planning', description: 'Plan approved catalogue products and materials', sortOrder: 2 }, { name: 'Installation', description: 'Coordinate installation and handover', sortOrder: 3 }] } } });
      await tx.quotation.update({ where: { id: q.id }, data: { acceptedAt: new Date(), status: 'ACCEPTED' } });
      await tx.auditLog.create({ data: { actorUserId: userId, action: 'ACCEPT', entity: 'Quotation', entityId: q.id, metadata: { versionId: version.id, deliveryProjectId: project.id } } });
      return project;
    }).catch(async error => { if (error?.code === 'P2002') { const accepted = await this.prisma.quotationAcceptance.findUnique({ where: { quotationId_customerId: { quotationId: q.id, customerId: userId } } }); if (accepted) return this.prisma.deliveryProject.findFirstOrThrow({ where: { quotationAcceptanceId: accepted.id } }); } throw error; });
  }

  async decline(userId: string, id: string) { const q = await this.prisma.quotation.findFirst({ where: { id, customerId: userId, status: 'APPROVED' } }); if (!q) throw new NotFoundException('Approved quotation not found'); return this.prisma.$transaction([this.prisma.quotation.update({ where: { id }, data: { status: 'DECLINED' } }), this.prisma.auditLog.create({ data: { actorUserId: userId, action: 'DECLINE', entity: 'Quotation', entityId: id } })]); }

  async customerChangeRequest(userId: string, id: string, note?: string) { const q = await this.prisma.quotation.findFirst({ where: { id, customerId: userId, status: 'APPROVED' } }); if (!q) throw new NotFoundException('Approved quotation not found'); return this.prisma.$transaction([this.prisma.quotation.update({ where: { id }, data: { status: 'CHANGES_REQUESTED' } }), this.prisma.quotationReviewEvent.create({ data: { quotationId: id, actorUserId: userId, action: 'CUSTOMER_REQUEST_CHANGES', note } }), this.prisma.auditLog.create({ data: { actorUserId: userId, action: 'CUSTOMER_REQUEST_CHANGES', entity: 'Quotation', entityId: id, metadata: { note } } })]); }
}
