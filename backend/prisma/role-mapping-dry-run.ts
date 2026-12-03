import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';

/** Read-only report. This intentionally never creates memberships or assignments. */
const prisma = new PrismaClient();
async function main() {
  const users = await prisma.user.findMany({ select: { id: true, email: true, role: true, memberships: { select: { companyId: true, status: true, assignments: { select: { role: { select: { key: true } } } } } }, customerMemberships: { select: { companyId: true, status: true } } } });
  const report = users.map(user => ({
    userId: user.id,
    emailFingerprint: createHash('sha256').update(user.email).digest('hex').slice(0, 16),
    legacyRole: user.role,
    recommendation: user.role === 'ADMIN' ? 'REVIEW_ADMIN_COMPATIBILITY' : user.role === 'CUSTOMER' ? 'REVIEW_CUSTOMER_COMPANY_MEMBERSHIP' : 'NO_LEGACY_MAPPING',
    activeStaffCompanies: user.memberships.filter(m => m.status === 'ACTIVE').map(m => ({ companyId: m.companyId, roles: m.assignments.map(a => a.role.key) })),
    activeCustomerCompanies: user.customerMemberships.filter(m => m.status === 'ACTIVE').map(m => m.companyId),
    unresolved: [
      ...(user.role === 'ADMIN' && user.memberships.length === 0 ? ['LEGACY_ADMIN_WITHOUT_COMPANY_MEMBERSHIP'] : []),
      ...(user.role === 'CUSTOMER' && user.customerMemberships.filter(m => m.status === 'ACTIVE').length !== 1 ? ['CUSTOMER_COMPANY_MAPPING_NOT_EXACTLY_ONE'] : []),
    ],
  }));
  console.log(JSON.stringify({ dryRun: true, writes: 0, users: report }, null, 2));
}
main().finally(() => prisma.$disconnect());
