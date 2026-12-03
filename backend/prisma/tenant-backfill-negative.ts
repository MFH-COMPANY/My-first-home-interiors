import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { apply } from './tenant-backfill';

const prisma = new PrismaClient();
const testDatabaseName = 'my_first_home_interiors_tenant_test';
const testDatabasePort = '55432';

function assertTestDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (url.hostname !== 'localhost' || url.port !== testDatabasePort || url.pathname.slice(1) !== testDatabaseName) throw new Error('Negative backfill tests require the disposable tenant test database');
}

async function expectFailure(operation: () => Promise<unknown>, message: string) {
  let failed = false;
  try { await operation(); } catch { failed = true; }
  if (!failed) throw new Error(`Expected failure: ${message}`);
  console.log(`PASS ${message}`);
}

async function main() {
  assertTestDatabase();
  const companyA = await prisma.company.create({ data: { name: `Backfill Test A ${randomUUID()}` } });
  const companyB = await prisma.company.create({ data: { name: `Backfill Test B ${randomUUID()}` } });
  const customer = await prisma.user.create({ data: { email: `backfill-${randomUUID()}@example.test`, passwordHash: 'test-only', role: 'CUSTOMER' } });
  const project = await prisma.project.create({ data: { name: 'Backfill Test Project', slug: `backfill-${randomUUID()}`, location: 'Test', propertyType: 'Test', area: 'Test', designStyle: 'Test', description: 'Test-only record', companyId: companyA.id } });
  try {
    await expectFailure(() => apply({ customers: [{ userId: customer.id, companyId: companyA.id }, { userId: customer.id, companyId: companyB.id }] }), 'ambiguous customer mapping rejected');
    await expectFailure(() => apply({ customers: [{ userId: 'missing-user', companyId: companyA.id }] }), 'missing customer rejected');
    await expectFailure(() => apply({ projects: [{ projectId: project.id, companyId: companyB.id }] }), 'already-owned cross-company project rejected');
    await apply({ customers: [{ userId: customer.id, companyId: companyA.id }] });
    await apply({ customers: [{ userId: customer.id, companyId: companyA.id }] });
    const membershipCount = await prisma.customerCompanyMembership.count({ where: { userId: customer.id, companyId: companyA.id } });
    if (membershipCount !== 1) throw new Error(`Expected idempotent membership count of 1, got ${membershipCount}`);
    console.log('PASS rerunning an approved mapping does not duplicate memberships');
  } finally {
    await prisma.customerCompanyMembership.deleteMany({ where: { userId: customer.id } });
    await prisma.project.delete({ where: { id: project.id } });
    await prisma.user.delete({ where: { id: customer.id } });
    await prisma.company.deleteMany({ where: { id: { in: [companyA.id, companyB.id] } } });
  }
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
