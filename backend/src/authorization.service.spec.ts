import { AuthorizationService } from './authorization.service';

describe('AuthorizationService', () => {
  it('resolves permissions from active role assignments', async () => {
    const prisma: any = { staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'staff.read' } }, { permission: { key: 'projects.read' } }] } }] }]) } };
    const service = new AuthorizationService(prisma);
    const context = await service.getContext('user-1');
    expect(context?.companyId).toBe('company-1');
    expect([...context!.permissions]).toEqual(['staff.read', 'projects.read']);
    expect(context?.roleKeys.has('MANAGER')).toBe(true);
  });

  it('returns no context for users without active membership', async () => {
    const service = new AuthorizationService({ staffMembership: { findMany: jest.fn().mockResolvedValue([]) } } as any);
    await expect(service.getContext('customer-1')).resolves.toBeNull();
  });

  it('denies access to a project from another company', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'projects.read' } }] } }] }]) },
      project: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('manager-1', 'company-2-project')).rejects.toHaveProperty('status', 404);
    expect(prisma.project.findFirst).toHaveBeenCalledWith({ where: { id: 'company-2-project', companyId: 'company-1' } });
  });

  it('denies a designer access to an unassigned project', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'DESIGNER', permissions: [{ permission: { key: 'projects.read' } }] } }] }]) },
      project: { findFirst: jest.fn().mockResolvedValue({ id: 'project-1', companyId: 'company-1', assignedDesignerUserId: 'designer-2' }) },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('designer-1', 'project-1')).rejects.toHaveProperty('status', 403);
  });

  it('does not let an ADMIN role label bypass the required project permission', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'membership-1', companyId: 'company-1', assignments: [{ role: { key: 'ADMIN', permissions: [] } }] }]) },
      project: { findFirst: jest.fn().mockResolvedValue({ id: 'project-1', companyId: 'company-1', assignedDesignerUserId: 'designer-2' }) },
    };
    await expect(new AuthorizationService(prisma).requireProjectAccess('admin-label-only', 'project-1')).rejects.toHaveProperty('status', 403);
  });

  it('fails closed when a user has multiple active memberships without explicit context', async () => {
    const prisma: any = { staffMembership: { findMany: jest.fn().mockResolvedValue([
      { id: 'm1', companyId: 'company-1', assignments: [] },
      { id: 'm2', companyId: 'company-2', assignments: [] },
    ]) } };
    await expect(new AuthorizationService(prisma).getContext('multi-company-user')).rejects.toHaveProperty('status', 403);
    await expect(new AuthorizationService(prisma).getContext('multi-company-user', 'company-2')).resolves.toMatchObject({ companyId: 'company-2' });
  });

  it('denies an administrator access to another company enquiry', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'm1', companyId: 'company-a', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'enquiries.read' } }] } }] }]) },
      enquiry: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(new AuthorizationService(prisma).requireEnquiryAccess('staff-a', 'enquiry-b')).rejects.toHaveProperty('status', 404);
    expect(prisma.enquiry.findFirst).toHaveBeenCalledWith({ where: { id: 'enquiry-b', assignedAdmin: { user: { memberships: { some: { companyId: 'company-a', status: 'ACTIVE' } } } } } });
  });

  it('denies an administrator access to another company booking', async () => {
    const prisma: any = {
      staffMembership: { findMany: jest.fn().mockResolvedValue([{ id: 'm1', companyId: 'company-a', assignments: [{ role: { key: 'MANAGER', permissions: [{ permission: { key: 'bookings.read' } }] } }] }]) },
      consultationBooking: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(new AuthorizationService(prisma).requireBookingAccess('staff-a', 'booking-b')).rejects.toHaveProperty('status', 404);
  });

  it('denies a customer another customer\'s Design Studio session and revision', async () => {
    const prisma: any = {
      designSession: { findFirst: jest.fn().mockResolvedValue(null) },
      designRevision: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new AuthorizationService(prisma);
    await expect(service.requireDesignSessionAccess('customer-a', 'session-b')).rejects.toHaveProperty('status', 404);
    await expect(service.requireDesignRevisionAccess('customer-a', 'revision-b')).rejects.toHaveProperty('status', 404);
    expect(prisma.designRevision.findFirst).toHaveBeenCalledWith({ where: { id: 'revision-b', session: { userId: 'customer-a' } } });
  });

  it('requires an active customer-company membership', async () => {
    const prisma: any = { customerCompanyMembership: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(new AuthorizationService(prisma).requireCustomerCompanyAccess('customer-a', 'company-b')).rejects.toHaveProperty('status', 404);
    expect(prisma.customerCompanyMembership.findFirst).toHaveBeenCalledWith({ where: { userId: 'customer-a', companyId: 'company-b', status: 'ACTIVE' } });
  });
});
