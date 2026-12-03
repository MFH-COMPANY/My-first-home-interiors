import { ForbiddenException } from '@nestjs/common';
import { AdminWorkflowsController } from './admin-workflows.controller';

describe('AdminWorkflowsController tenant boundaries', () => {
  it('rejects assigning an enquiry to an admin outside the active company', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ userId: 'company-a-user' }]) },
      admin: { findMany: jest.fn().mockResolvedValue([{ id: 'company-a-admin' }]) },
      enquiry: { findFirstOrThrow: jest.fn().mockResolvedValue({ id: 'enquiry-a' }) },
    };
    const authorization = { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-a' }) };
    const controller = new AdminWorkflowsController(prisma, authorization as any);
    await expect(controller.updateEnquiry('enquiry-a', { assignedAdminId: 'company-b-admin' }, { id: 'manager-a' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.enquiry.update).toBeUndefined();
  });
});
