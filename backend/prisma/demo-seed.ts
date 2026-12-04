import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { seedFoundation } from './seed';

/**
 * Deliberately separate from the normal seed. This script only accepts the
 * disposable tenant-test database unless an operator supplies a second,
 * explicit protected-database acknowledgement.
 */
const prisma = new PrismaClient();
const DEMO_COMPANY = 'MFH Demo Tenant (Isolated)';
const DEMO_PASSWORD_ENV = 'MFH_DEMO_PASSWORD';
const PROTECTED_DATABASE_ACK = 'I_UNDERSTAND_PROTECTED_DEMO_DATABASE';

const accounts = [
  { email: 'admin@gmail.com', role: 'ADMIN', name: 'Demo Owner Admin' },
  { email: 'manager@gmail.com', role: 'MANAGER', name: 'Demo Manager' },
  { email: 'vendor@gmail.com', role: 'VENDOR', name: 'Demo Vendor Contact' },
  { email: 'siteengineer@gmail.com', role: 'SITE_ENGINEER', name: 'Demo Site Engineer' },
  { email: 'designer@gmail.com', role: 'DESIGNER', name: 'Demo Designer' },
  { email: 'client@gmail.com', role: 'CLIENT', name: 'Demo Customer' },
] as const;

function databaseIdentity() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('Demo seed refused: DATABASE_URL is required');
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('Demo seed refused: DATABASE_URL is not a valid PostgreSQL URL'); }
  const database = url.pathname.replace(/^\//, '').split('?')[0];
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  const isDisposable = isLocal && url.port === '55432' && database === 'my_first_home_interiors_tenant_test';
  const isProtectedMain = isLocal && url.port === '5433';
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed refused: NODE_ENV=production');
  if (process.env.MFH_DEMO_ENV !== 'isolated') throw new Error('Demo seed refused: set MFH_DEMO_ENV=isolated');
  if (isProtectedMain && process.env.MFH_DEMO_DATABASE_ACK !== PROTECTED_DATABASE_ACK) {
    throw new Error('Demo seed refused: port 5433 is protected; use the isolated tenant database or provide the separate acknowledgement');
  }
  if (!isDisposable && !isProtectedMain) throw new Error('Demo seed refused: only localhost tenant-test:55432 is recognised');
  return { host: url.hostname, port: url.port, database, protected: isProtectedMain };
}

async function requiredRole(key: string) {
  return prisma.role.findFirstOrThrow({ where: { companyId: null, key } });
}

async function accountUser(account: typeof accounts[number], passwordHash: string) {
  const existing = await prisma.user.findUnique({ where: { email: account.email } });
  if (existing && existing.role !== account.role) {
    throw new Error(`Demo seed refused: ${account.email} already has role ${existing.role}, expected ${account.role}`);
  }
  return existing ?? prisma.user.create({ data: { email: account.email, passwordHash, role: account.role, profile: { create: { name: account.name } } } });
}

async function main() {
  const identity = databaseIdentity();
  if (identity.protected) console.warn('Protected database acknowledgement supplied; demo records remain tenant-scoped.');
  const password = process.env[DEMO_PASSWORD_ENV];
  if (!password || password.length < 8) throw new Error(`Demo seed refused: ${DEMO_PASSWORD_ENV} must be supplied and be at least 8 characters`);

  await seedFoundation();
  const passwordHash = await bcrypt.hash(password, 12);
  const company = await prisma.company.upsert({ where: { name: DEMO_COMPANY }, update: {}, create: { name: DEMO_COMPANY } });
  const users = new Map<string, any>();
  const existingUserEmails = new Set<string>();
  for (const account of accounts) {
    const existing = await prisma.user.findUnique({ where: { email: account.email }, select: { id: true } });
    if (existing) existingUserEmails.add(account.email);
    users.set(account.role, await accountUser(account, passwordHash));
  }

  const staff = accounts.filter(account => account.role !== 'CLIENT');
  const staffMemberships = new Map<string, any>();
  for (const account of staff) {
    const user = users.get(account.role);
    const priorMembership = await prisma.staffMembership.findUnique({ where: { companyId_userId: { companyId: company.id, userId: user.id } } });
    if (existingUserEmails.has(account.email) && !priorMembership) throw new Error(`Demo seed refused: existing account ${account.email} is not already a member of the isolated demo company`);
    const membership = await prisma.staffMembership.upsert({ where: { companyId_userId: { companyId: company.id, userId: user.id } }, update: { status: 'ACTIVE' }, create: { companyId: company.id, userId: user.id, status: 'ACTIVE' } });
    const role = await requiredRole(account.role);
    const assignment = await prisma.userRoleAssignment.findUnique({ where: { membershipId_roleId: { membershipId: membership.id, roleId: role.id } } });
    const otherAssignments = await prisma.userRoleAssignment.findMany({ where: { membershipId: membership.id }, include: { role: true } });
    if (otherAssignments.some(item => item.role.key !== account.role)) throw new Error(`Demo seed refused: ${account.email} has an unexpected role assignment`);
    if (!assignment) await prisma.userRoleAssignment.create({ data: { membershipId: membership.id, roleId: role.id } });
    staffMemberships.set(account.role, membership);
  }

  const customer = users.get('CLIENT');
  const priorCustomerMembership = await prisma.customerCompanyMembership.findUnique({ where: { companyId_userId: { companyId: company.id, userId: customer.id } } });
  if (existingUserEmails.has('client@gmail.com') && !priorCustomerMembership) throw new Error('Demo seed refused: existing account client@gmail.com is not already a member of the isolated demo company');
  await prisma.customerProfile.upsert({ where: { userId: customer.id }, update: { name: 'Demo Customer', location: 'Bengaluru' }, create: { userId: customer.id, name: 'Demo Customer', location: 'Bengaluru' } });
  await prisma.customerCompanyMembership.upsert({ where: { companyId_userId: { companyId: company.id, userId: customer.id } }, update: { status: 'ACTIVE' }, create: { companyId: company.id, userId: customer.id, status: 'ACTIVE' } });

  const vendor = await prisma.vendorProfile.findFirst({ where: { legalName: 'MFH Demo External Vendor Organisation' } }) ?? await prisma.vendorProfile.create({ data: { legalName: 'MFH Demo External Vendor Organisation', contactEmail: 'vendor@gmail.com', verificationStatus: 'VERIFIED' } });
  const priorVendorMembership = await prisma.vendorCompanyMembership.findUnique({ where: { companyId_vendorId: { companyId: company.id, vendorId: vendor.id } } });
  if (existingUserEmails.has('vendor@gmail.com') && !priorVendorMembership) throw new Error('Demo seed refused: existing account vendor@gmail.com is not already linked to the isolated demo vendor organisation');
  await prisma.vendorCompanyMembership.upsert({ where: { companyId_vendorId: { companyId: company.id, vendorId: vendor.id } }, update: { userId: users.get('VENDOR').id, status: 'ACTIVE', verificationStatus: 'VERIFIED' }, create: { companyId: company.id, vendorId: vendor.id, userId: users.get('VENDOR').id, status: 'ACTIVE', verificationStatus: 'VERIFIED' } });

  const category = await prisma.catalogueCategory.upsert({ where: { companyId_name: { companyId: company.id, name: 'Demo Materials' } }, update: {}, create: { companyId: company.id, name: 'Demo Materials', slug: 'demo-materials' } });
  const product = await prisma.catalogueProduct.upsert({ where: { sku: 'MFH-DEMO-MAT-001' }, update: { companyId: company.id, categoryId: category.id }, create: { companyId: company.id, categoryId: category.id, name: 'Demo Oak Veneer Panel', sku: 'MFH-DEMO-MAT-001', description: 'Clearly labelled demo catalogue material.', material: 'Oak veneer', visibility: 'COMPANY_ONLY', status: 'PUBLISHED', priceCents: 125000, baseCostCents: 80000, sellingPriceCents: 125000, supplierVendorId: vendor.id, tags: ['demo', 'isolated'] } });
  const portfolioProject = await prisma.project.upsert({ where: { slug: 'mfh-demo-portfolio-project' }, update: { companyId: company.id, status: 'PUBLISHED', visibility: 'COMPANY' }, create: { companyId: company.id, name: 'Demo 2 BHK Portfolio Project', slug: 'mfh-demo-portfolio-project', location: 'Bengaluru', propertyType: '2 BHK', area: '1200 sq ft', designStyle: 'Warm contemporary', description: 'Clearly labelled isolated demo portfolio project.', status: 'PUBLISHED', visibility: 'COMPANY' } });
  const project = await prisma.deliveryProject.upsert({ where: { companyId_projectNumber: { companyId: company.id, projectNumber: 'MFH-DEMO-001' } }, update: { customerId: customer.id, createdBy: users.get('ADMIN').id, projectStatus: 'EXECUTION_IN_PROGRESS' }, create: { companyId: company.id, projectNumber: 'MFH-DEMO-001', customerId: customer.id, projectName: 'Demo 2 BHK — Bengaluru', projectType: '2 BHK', propertyAddress: 'Demo address, Bengaluru', description: 'Isolated demonstration project only.', projectStatus: 'EXECUTION_IN_PROGRESS', createdBy: users.get('ADMIN').id } });
  for (const role of ['MANAGER', 'DESIGNER', 'SITE_ENGINEER']) await prisma.deliveryProjectAssignment.upsert({ where: { projectId_membershipId: { projectId: project.id, membershipId: staffMemberships.get(role).id } }, update: { assignedByUserId: users.get('ADMIN').id }, create: { projectId: project.id, membershipId: staffMemberships.get(role).id, assignedByUserId: users.get('ADMIN').id } });
  const milestone = await prisma.projectMilestone.findFirst({ where: { projectId: project.id, name: 'Demo design approval' } }) ?? await prisma.projectMilestone.create({ data: { projectId: project.id, name: 'Demo design approval', description: 'Published demo milestone.', isPublishedToClient: true, sortOrder: 1 } });
  const task = await prisma.projectTask.findFirst({ where: { projectId: project.id, title: 'Demo site measurement' } }) ?? await prisma.projectTask.create({ data: { projectId: project.id, milestoneId: milestone.id, title: 'Demo site measurement', description: 'Assigned demo operational task.', assignedMembershipId: staffMemberships.get('SITE_ENGINEER').id } });
  await prisma.projectProgressUpdate.upsert({ where: { id: 'mfh-demo-progress-001' }, update: { summary: 'Demo installation is progressing.', percentComplete: 45, isPublishedToClient: true }, create: { id: 'mfh-demo-progress-001', projectId: project.id, authorUserId: users.get('SITE_ENGINEER').id, summary: 'Demo installation is progressing.', percentComplete: 45, isPublishedToClient: true } });
  await prisma.procurementRequest.upsert({ where: { id: 'mfh-demo-request-001' }, update: { status: 'PENDING', quantity: 4, requestedByUserId: users.get('SITE_ENGINEER').id, projectId: portfolioProject.id }, create: { id: 'mfh-demo-request-001', companyId: company.id, projectId: portfolioProject.id, requestedByUserId: users.get('SITE_ENGINEER').id, description: 'Demo oak veneer panels', quantity: 4, catalogueProductId: product.id } });
  await prisma.purchaseOrder.upsert({ where: { id: 'mfh-demo-order-001' }, update: { status: 'DRAFT', totalCents: 500000, projectId: portfolioProject.id }, create: { id: 'mfh-demo-order-001', companyId: company.id, vendorId: vendor.id, projectId: portfolioProject.id, status: 'DRAFT', totalCents: 500000 } });

  const brief = await prisma.designBrief.upsert({ where: { id: 'mfh-demo-brief-001' }, update: { status: 'SUBMITTED' }, create: { id: 'mfh-demo-brief-001', companyId: company.id, customerId: customer.id, roomType: 'Living room', preferredStyle: 'Warm contemporary', status: 'SUBMITTED', projectDetails: { demo: true } } });
  const quotation = await prisma.quotation.upsert({ where: { id: 'mfh-demo-quotation-001' }, update: { status: 'APPROVED', totalCents: 500000, customerId: customer.id, projectId: portfolioProject.id, deliveryProjectId: project.id, briefId: brief.id }, create: { id: 'mfh-demo-quotation-001', companyId: company.id, projectId: portfolioProject.id, deliveryProjectId: project.id, createdByUserId: users.get('ADMIN').id, customerId: customer.id, briefId: brief.id, status: 'APPROVED', totalCents: 500000 } });
  const version = await prisma.quotationVersion.upsert({ where: { quotationId_version: { quotationId: quotation.id, version: 1 } }, update: { status: 'APPROVED', totalCents: 500000 }, create: { quotationId: quotation.id, version: 1, status: 'APPROVED', subtotalCents: 400000, labourCents: 40000, installationCents: 20000, transportationCents: 10000, taxCents: 30000, contingencyCents: 0, marginCents: 0, totalCents: 500000, inputs: { demo: true }, assumptions: { label: 'Isolated demo calculation' }, priceStatus: 'VERIFIED', approvedAt: new Date(), approvedByUserId: users.get('ADMIN').id } });
  const quotationPackage = await prisma.quotationPackage.upsert({ where: { id: 'mfh-demo-package-001' }, update: { totalCents: 400000 }, create: { id: 'mfh-demo-package-001', versionId: version.id, name: 'Demo interiors package', description: 'Demo-only package.', includedServices: ['Design'], exclusions: [], assumptions: { demo: true }, subtotalCents: 400000, labourCents: 40000, installationCents: 20000, transportationCents: 10000, taxCents: 30000, contingencyCents: 0, marginCents: 0, totalCents: 500000 } });
  await prisma.quotationLine.upsert({ where: { id: 'mfh-demo-line-001' }, update: { quantity: 4, unitPriceCents: 100000, extendedCents: 400000 }, create: { id: 'mfh-demo-line-001', packageId: quotationPackage.id, productId: product.id, description: 'Demo oak veneer panels', quantity: 4, unit: 'panel', unitPriceCents: 100000, extendedCents: 400000, priceSource: 'demo-catalogue', priceVerifiedAt: new Date(), assumptions: { calculation: '4 × ₹100,000 = ₹400,000' } } });
  await prisma.designSession.upsert({ where: { id: 'mfh-demo-design-session-001' }, update: { status: 'COMPLETED' }, create: { id: 'mfh-demo-design-session-001', userId: customer.id, roomType: 'Living room', style: 'Warm contemporary', status: 'COMPLETED', consentAt: new Date(), requirements: 'Demo design brief' } });
  await prisma.designRevision.upsert({ where: { id: 'mfh-demo-design-revision-001' }, update: { status: 'COMPLETED' }, create: { id: 'mfh-demo-design-revision-001', sessionId: 'mfh-demo-design-session-001', prompt: 'Demo revision: soften the living room palette.', status: 'COMPLETED' } });

  await prisma.consultationBooking.upsert({ where: { id: 'mfh-demo-consultation-001' }, update: { userId: customer.id, status: 'CONFIRMED' }, create: { id: 'mfh-demo-consultation-001', userId: customer.id, name: 'Demo Customer', email: 'client@gmail.com', phone: '+91 90000 00000', preferredAt: new Date('2027-01-15T10:00:00+05:30'), propertyType: '2 BHK', location: 'Bengaluru', notes: 'Demo consultation only.', consentAt: new Date(), status: 'CONFIRMED', assignedAdminId: (await prisma.admin.upsert({ where: { userId: users.get('ADMIN').id }, update: { displayName: 'Demo Owner Admin' }, create: { userId: users.get('ADMIN').id, displayName: 'Demo Owner Admin' } })).id } });
  console.log(JSON.stringify({ seeded: true, environment: identity, company: DEMO_COMPANY, accounts: accounts.map(account => ({ email: account.email, role: account.role })), task: task.title }, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
