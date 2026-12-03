import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

type Mapping = {
  customers?: Array<{ userId: string; companyId: string }>;
  projects?: Array<{ projectId: string; companyId: string }>;
};

export function validateMapping(mapping: Mapping) {
  const customers = mapping.customers ?? [];
  const projects = mapping.projects ?? [];
  const customerUsers = new Set(customers.map(item => item.userId));
  const projectIds = new Set(projects.map(item => item.projectId));
  if (customerUsers.size !== customers.length) throw new Error('A customer may not be assigned to multiple companies in one backfill; resolve the ambiguity first');
  if (projectIds.size !== projects.length) throw new Error('Duplicate project mapping supplied');
}

const prisma = new PrismaClient();
const testDatabaseName = 'my_first_home_interiors_tenant_test';
const testDatabasePort = '55432';

function databaseUrl() {
  return process.env.DATABASE_URL ?? '';
}

function assertTestDatabase() {
  const url = new URL(databaseUrl());
  if (url.hostname !== 'localhost' || url.port !== testDatabasePort || url.pathname.slice(1) !== testDatabaseName) {
    throw new Error('Tenant backfill is restricted to the disposable tenant test database on localhost:55432');
  }
}

async function inspect() {
  const [unassignedProjects, unclassifiedProjects, customersWithoutMembership, ambiguousCustomers, orphanStaff, orphanCustomers, companyProjects] = await Promise.all([
    prisma.project.count({ where: { companyId: null } }),
    prisma.project.count({ where: { visibility: 'UNCLASSIFIED' } }),
    prisma.user.count({ where: { role: 'CUSTOMER', customerMemberships: { none: { status: 'ACTIVE' } } } }),
    prisma.customerCompanyMembership.groupBy({ by: ['userId'], where: { status: 'ACTIVE' }, _count: { userId: true }, having: { userId: { _count: { gt: 1 } } } }),
    prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "StaffMembership" sm LEFT JOIN "Company" c ON c.id = sm."companyId" LEFT JOIN "User" u ON u.id = sm."userId" WHERE c.id IS NULL OR u.id IS NULL`,
    prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM "CustomerCompanyMembership" cm LEFT JOIN "Company" c ON c.id = cm."companyId" LEFT JOIN "User" u ON u.id = cm."userId" WHERE c.id IS NULL OR u.id IS NULL`,
    prisma.project.count({ where: { companyId: { not: null } } }),
  ]);
  return {
    unassignedProjects,
    unclassifiedProjects,
    customersWithoutMembership,
    ambiguousCustomers: ambiguousCustomers.length,
    orphanStaffMemberships: Number(orphanStaff[0]?.count ?? 0),
    orphanCustomerMemberships: Number(orphanCustomers[0]?.count ?? 0),
    existingCompanyProjects: companyProjects,
  };
}

function loadMapping() {
  const path = process.argv[process.argv.indexOf('--mapping') + 1];
  if (!path || path === '--apply') throw new Error('--mapping <json-file> is required for an approved backfill');
  return JSON.parse(readFileSync(resolve(path), 'utf8')) as Mapping;
}

export async function apply(mapping: Mapping) {
  const customers = mapping.customers ?? [];
  const projects = mapping.projects ?? [];
  validateMapping(mapping);
  await prisma.$transaction(async tx => {
    for (const item of customers) {
      const [user, company] = await Promise.all([
        tx.user.findUnique({ where: { id: item.userId }, select: { id: true, role: true } }),
        tx.company.findUnique({ where: { id: item.companyId }, select: { id: true } }),
      ]);
      if (!user || user.role !== 'CUSTOMER' || !company) throw new Error(`Invalid customer mapping: ${item.userId} -> ${item.companyId}`);
      await tx.customerCompanyMembership.upsert({ where: { companyId_userId: item }, update: { status: 'ACTIVE' }, create: { companyId: item.companyId, userId: item.userId } });
    }
    for (const item of projects) {
      const project = await tx.project.findUnique({ where: { id: item.projectId }, select: { id: true, companyId: true } });
      const company = await tx.company.findUnique({ where: { id: item.companyId }, select: { id: true } });
      if (!project || !company || project.companyId) throw new Error(`Invalid or already assigned project mapping: ${item.projectId} -> ${item.companyId}`);
      await tx.project.update({ where: { id: item.projectId }, data: { companyId: item.companyId, visibility: 'COMPANY' } });
    }
  });
}

async function main() {
  const dryRun = !process.argv.includes('--apply') || process.argv.includes('--dry-run');
  const approved = process.argv.includes('--apply') && process.env.TENANT_BACKFILL_APPROVED === 'I_UNDERSTAND_TEST_DATA_ONLY';
  if (!dryRun && !approved) throw new Error('Use --dry-run, or --apply with TENANT_BACKFILL_APPROVED=I_UNDERSTAND_TEST_DATA_ONLY');
  assertTestDatabase();
  const before = await inspect();
  console.log(JSON.stringify({ dryRun, before }, null, 2));
  if (before.ambiguousCustomers || before.orphanStaffMemberships || before.orphanCustomerMemberships) throw new Error('Ambiguous or orphaned ownership detected; no backfill is safe');
  if (dryRun) { console.log('Dry run complete; no changes were made'); return; }
  await apply(loadMapping());
  const after = await inspect();
  console.log(JSON.stringify({ after }, null, 2));
}

if (require.main === module) main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
