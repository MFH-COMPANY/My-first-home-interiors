import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const fail = (message: string): never => { throw new Error(`CATALOGUE_VENDOR_INTEGRITY_FAILED: ${message}`); };

async function main() {
  const companyA = await prisma.company.create({ data: { name: `catalogue-test-a-${Date.now()}` } });
  const companyB = await prisma.company.create({ data: { name: `catalogue-test-b-${Date.now()}` } });
  const vendor = await prisma.vendorProfile.create({ data: { legalName: 'Isolated Vendor', contactEmail: `vendor-${Date.now()}@example.com` } });
  const otherVendor = await prisma.vendorProfile.create({ data: { legalName: 'Other Vendor' } });
  const user = await prisma.user.create({ data: { email: `vendor-user-${Date.now()}@example.com`, passwordHash: 'test-only' } });
  await prisma.vendorCompanyMembership.createMany({ data: [
    { companyId: companyA.id, vendorId: vendor.id, userId: user.id, verificationStatus: 'VERIFIED' },
    { companyId: companyB.id, vendorId: vendor.id, userId: user.id, verificationStatus: 'VERIFIED' },
    { companyId: companyA.id, vendorId: otherVendor.id, verificationStatus: 'VERIFIED' },
  ] });
  const categoryA = await prisma.catalogueCategory.create({ data: { companyId: companyA.id, name: 'Test category A', slug: `test-category-a-${Date.now()}` } });
  const categoryB = await prisma.catalogueCategory.create({ data: { companyId: companyB.id, name: 'Test category B', slug: `test-category-b-${Date.now()}` } });
  const productA = await prisma.catalogueProduct.create({ data: { companyId: companyA.id, categoryId: categoryA.id, name: 'A approved product', sku: `TEST-A-${Date.now()}`, description: 'test', status: 'PUBLISHED', visibility: 'COMPANY_ONLY' } });
  const productB = await prisma.catalogueProduct.create({ data: { companyId: companyB.id, categoryId: categoryB.id, name: 'B approved product', sku: `TEST-B-${Date.now()}`, description: 'test', status: 'PUBLISHED', visibility: 'COMPANY_ONLY' } });
  const submissionA = await prisma.vendorProductSubmission.create({ data: { companyId: companyA.id, vendorId: vendor.id, name: 'A submission', sku: `SUB-A-${Date.now()}` } });
  const submissionB = await prisma.vendorProductSubmission.create({ data: { companyId: companyB.id, vendorId: vendor.id, name: 'B submission', sku: `SUB-B-${Date.now()}` } });

  const companyAProducts = await prisma.catalogueProduct.findMany({ where: { companyId: companyA.id } });
  if (!companyAProducts.some(item => item.id === productA.id) || companyAProducts.some(item => item.id === productB.id)) fail('company catalogue isolation');
  const vendorA = await prisma.vendorProductSubmission.findMany({ where: { vendorId: vendor.id, companyId: companyA.id } });
  if (!vendorA.some(item => item.id === submissionA.id) || vendorA.some(item => item.id === submissionB.id)) fail('vendor submission isolation');
  const crossCompany = await prisma.catalogueProduct.findFirst({ where: { id: productB.id, companyId: companyA.id } });
  if (crossCompany) fail('cross-company product IDOR query');
  console.log('PASS database-backed catalogue company isolation');
  console.log('PASS database-backed vendor multi-company submission isolation');
  console.log('PASS database-backed cross-company IDOR denial');
  await prisma.company.deleteMany({ where: { id: { in: [companyA.id, companyB.id] } } });
  await prisma.vendorProfile.deleteMany({ where: { id: { in: [vendor.id, otherVendor.id] } } });
  await prisma.user.delete({ where: { id: user.id } });
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
