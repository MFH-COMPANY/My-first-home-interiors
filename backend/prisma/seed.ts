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
];
const rolePermissions: Record<string, string[]> = {
  ADMIN: permissions.map(([key]) => key),
  MANAGER: ['company.read', 'staff.read', 'roles.read', 'projects.read', 'catalogue.read', 'enquiries.read', 'enquiries.update', 'bookings.read', 'bookings.update'],
  DESIGNER: ['projects.read', 'projects.read.assigned'],
  CUSTOMER: [],
};

async function main() {
  for (const name of categories) await prisma.catalogueCategory.upsert({ where: { name }, update: {}, create: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') } });
  const furniture = await prisma.catalogueCategory.findUniqueOrThrow({ where: { name: 'Sofas' } });
  await prisma.catalogueProduct.upsert({ where: { sku: 'SAMPLE-VERIFY-001' }, update: {}, create: { categoryId: furniture.id, name: 'SAMPLE — Owner verification required', sku: 'SAMPLE-VERIFY-001', description: 'Placeholder catalogue record. Replace with verified company product information before publishing.', status: 'DRAFT', tags: ['sample', 'unverified'] } });
  for (const [key, description] of permissions) await prisma.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
  for (const [key, name] of [['ADMIN', 'Administrator'], ['MANAGER', 'Manager'], ['DESIGNER', 'Designer'], ['CUSTOMER', 'Customer']] as const) {
    const existing = await prisma.role.findFirst({ where: { companyId: null, key } });
    const role = existing ?? await prisma.role.create({ data: { key, name } });
    for (const permissionKey of rolePermissions[key]) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { key: permissionKey } });
      await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } }, update: {}, create: { roleId: role.id, permissionId: permission.id } });
    }
  }
}
main().finally(() => prisma.$disconnect());
