import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const [companies, staffMemberships, customerMemberships, sessions, revisions, unassignedProjects, unclassifiedProjects] = await Promise.all([
    prisma.company.count(),
    prisma.staffMembership.count(),
    prisma.customerCompanyMembership.count(),
    prisma.designSession.count(),
    prisma.designRevision.count(),
    prisma.project.count({ where: { companyId: null } }),
    prisma.project.count({ where: { visibility: 'UNCLASSIFIED' } }),
  ]);
  const duplicateCustomerMemberships = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM (SELECT "companyId", "userId", COUNT(*) FROM "CustomerCompanyMembership" GROUP BY "companyId", "userId" HAVING COUNT(*) > 1) duplicates`;
  if (Number(duplicateCustomerMemberships[0]?.count ?? 0) !== 0) throw new Error('Duplicate customer-company memberships detected');
  console.log(JSON.stringify({ companies, staffMemberships, customerMemberships, designSessions: sessions, designRevisions: revisions, unassignedProjects, unclassifiedProjects }, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
