import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const categories = ['Sofas','Beds','Wardrobes','TV units','Dining tables','Modular kitchens','Storage furniture','Wood','Plywood','Laminates','Acrylic finishes','Marble','Tiles','Wallpapers','Glass','Fabrics','Metal finishes','Ceiling lights','Pendant lights','Chandeliers','LED lighting','Wall lights','Wall finishes','Flooring','Ceiling designs','Decorative finishes'];
const permissions = [
  ['company.read', 'Read company information'], ['company.update', 'Update company information'],
  ['staff.read', 'Read staff memberships'], ['staff.invite', 'Invite staff members'],
  ['staff.role.assign', 'Assign staff roles'], ['staff.suspend', 'Suspend staff memberships'],
  ['roles.read', 'Read roles'], ['roles.manage', 'Manage roles'], ['permissions.read', 'Read permissions'],
  ['projects.read', 'Read company projects'], ['projects.read.assigned', 'Read only assigned projects'], ['projects.create', 'Create projects'], ['projects.update', 'Update projects'],
  ['projects.publish', 'Publish projects'], ['catalogue.read', 'Read catalogue'], ['catalogue.manage', 'Manage catalogue'],
  ['enquiries.read', 'Read enquiries'], ['enquiries.update', 'Update enquiries'], ['bookings.read', 'Read bookings'],
  ['bookings.update', 'Update bookings'], ['audit.read', 'Read audit logs'],
  ['company.manage', 'Manage company administration'], ['staff.assign', 'Assign staff and projects'],
    ['design_studio.access', 'Access AI Design Studio'], ['quotation.read', 'Read quotations'], ['quotation.create', 'Create quotations'],
  ['quotation.approve', 'Approve quotations'], ['finance.read', 'Read permitted financial information'],
  ['finance.approve', 'Approve sensitive financial actions'], ['procurement.request', 'Request project materials'],
  ['procurement.approve', 'Approve material requests'], ['vendor.orders.read', 'Read assigned purchase orders'],
  ['vendor.updates.write', 'Submit vendor delivery updates'], ['site.reports.write', 'Submit site reports'],
  ['site.materials.receive', 'Record received and damaged quantities'], ['site.attendance.write', 'Submit attendance and wage information'],
  ['design.manage.assigned', 'Manage assigned design work'], ['client.projects.read', 'Read confirmed published client projects'],
  ['vendors.read', 'Read company vendor relationships'], ['vendors.invite', 'Invite vendors'], ['vendors.verify', 'Verify vendor relationships'], ['vendors.manage', 'Suspend or reactivate vendors'], ['vendors.approve', 'Review vendor catalogue submissions'],
  ['client.costs.read', 'Read approved client-facing costs'],
];
const rolePermissions: Record<string, string[]> = {
  // ADMIN and OWNER are equivalent company-administrator policies for
  // compatibility. This only applies to an explicit active assignment; the
  // legacy User.role value never creates a company membership automatically.
  ADMIN: permissions.map(([key]) => key),
  OWNER: permissions.map(([key]) => key),
    MANAGER: ['company.read', 'staff.read', 'roles.read', 'projects.read', 'projects.read.assigned', 'projects.update', 'staff.assign', 'catalogue.read', 'catalogue.manage', 'vendors.read', 'vendors.invite', 'vendors.verify', 'vendors.manage', 'vendors.approve', 'enquiries.read', 'enquiries.update', 'bookings.read', 'bookings.update', 'procurement.approve', 'quotation.read', 'quotation.create'],
  VENDOR: ['vendor.orders.read', 'vendor.updates.write'],
  SITE_ENGINEER: ['projects.read.assigned', 'site.reports.write', 'procurement.request', 'site.materials.receive', 'site.attendance.write', 'catalogue.read'],
  DESIGNER: ['projects.read.assigned', 'design.manage.assigned', 'catalogue.read'],
  CLIENT: ['client.projects.read', 'client.costs.read'],
  CUSTOMER: [],
};

export async function seedFoundation() {
  for (const name of categories) { const existing = await prisma.catalogueCategory.findFirst({ where: { companyId: null, name } }); if (!existing) await prisma.catalogueCategory.create({ data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') } }); }
  const furniture = await prisma.catalogueCategory.findFirstOrThrow({ where: { companyId: null, name: 'Sofas' } });
  await prisma.catalogueProduct.upsert({ where: { sku: 'SAMPLE-VERIFY-001' }, update: {}, create: { categoryId: furniture.id, name: 'SAMPLE — Owner verification required', sku: 'SAMPLE-VERIFY-001', description: 'Placeholder catalogue record. Replace with verified company product information before publishing.', status: 'DRAFT', tags: ['sample', 'unverified'] } });
  for (const [key, description] of permissions) await prisma.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
  for (const [key, name] of [['ADMIN', 'Administrator'], ['OWNER', 'Owner'], ['MANAGER', 'Manager'], ['VENDOR', 'Vendor'], ['SITE_ENGINEER', 'Site Engineer'], ['DESIGNER', 'Designer'], ['CLIENT', 'Client'], ['CUSTOMER', 'Customer']] as const) {
    const existing = await prisma.role.findFirst({ where: { companyId: null, key } });
    const role = existing ?? await prisma.role.create({ data: { key, name } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const permissionKey of rolePermissions[key]) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { key: permissionKey } });
      await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } }, update: {}, create: { roleId: role.id, permissionId: permission.id } });
    }
  }
}

async function main() {
  await seedFoundation();
}

if (require.main === module) main().finally(() => prisma.$disconnect());
