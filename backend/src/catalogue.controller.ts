import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Controller('catalogue')
export class CatalogueController {
  constructor(private prisma: PrismaService) {}
  @Get('categories') categories() { return this.prisma.catalogueCategory.findMany({ where: { companyId: null }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true } }); }
  @Get('products') products(@Query('categoryId') categoryId?: string, @Query('search') search?: string) {
    const where: any = { OR: [{ visibility: 'PUBLIC' }, { companyId: null, status: 'PUBLISHED' }] }; if (categoryId) where.categoryId = categoryId;
    if (search) { const visibility = where.OR; delete where.OR; where.AND = [{ OR: visibility }, { OR: [{ name: { contains: search, mode: 'insensitive' } }, { sku: { contains: search, mode: 'insensitive' } }] }]; }
    return this.prisma.catalogueProduct.findMany({ where, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true, sku: true, description: true, material: true, colour: true, finish: true, dimensions: true, availability: true, sellingPriceCents: true, currency: true, category: { select: { id: true, name: true, slug: true } }, images: { select: { url: true, altText: true, sortOrder: true }, orderBy: { sortOrder: 'asc' } } } });
  }
}
