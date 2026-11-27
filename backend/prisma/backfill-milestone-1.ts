import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const companyName = process.env.MFH_COMPANY_NAME?.trim();
  const adminEmail = process.env.MFH_CURRENT_ADMIN_EMAIL?.trim().toLowerCase();
  if (!companyName || !adminEmail) throw new Error('Set MFH_COMPANY_NAME and MFH_CURRENT_ADMIN_EMAIL before running this one-time backfill');
  const dryRun = process.argv.includes('--dry-run') || process.env.MFH_BACKFILL_DRY_RUN === 'true';

  const admin = await prisma.user.findUnique({ where: { email: adminEmail }, include: { admin: true, memberships: { include: { company: true, assignments: { include: { role: true } } } } } });
  if (!admin || admin.role !== 'ADMIN' || !admin.admin) throw new Error('The supplied email is not the existing Admin account');
  const company = await prisma.company.findUnique({ where: { name: companyName }, include: { memberships: true, projects: { select: { id: true, name: true, companyId: true } } } });
  const existingMemberships = admin.memberships.filter(membership => membership.companyId === company?.id);
  const conflictingMemberships = admin.memberships.filter(membership => membership.companyId !== company?.id);
  const unassignedProjects = await prisma.project.count({ where: { companyId: null } });

  console.log(JSON.stringify({ dryRun, companyName, adminEmail, existingCompanyId: company?.id ?? null, existingMembershipCount: existingMemberships.length, conflictingMembershipCount: conflictingMemberships.length, companyProjectCount: company?.projects.length ?? 0, unassignedProjectCount: unassignedProjects }, null, 2));
  if (conflictingMemberships.length) throw new Error('The Admin already has membership in another company; stop and verify the intended tenant before continuing');
  if (existingMemberships.length > 1) throw new Error('Conflicting duplicate Admin memberships were found; stop and repair them manually');
  if (dryRun) { console.log('Dry run complete; no changes were made'); return; }

  await prisma.$transaction(async tx => {
    const company = await tx.company.upsert({ where: { name: companyName }, update: {}, create: { name: companyName } });
    const membership = await tx.staffMembership.upsert({ where: { companyId_userId: { companyId: company.id, userId: admin.id } }, update: { status: 'ACTIVE' }, create: { companyId: company.id, userId: admin.id } });
    const role = await tx.role.findFirst({ where: { companyId: null, key: 'ADMIN' } });
    if (!role) throw new Error('System ADMIN role is missing; run the seed first');
    await tx.userRoleAssignment.upsert({ where: { membershipId_roleId: { membershipId: membership.id, roleId: role.id } }, update: {}, create: { membershipId: membership.id, roleId: role.id } });
  });
  console.log('Milestone 1 Admin/company backfill completed');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
