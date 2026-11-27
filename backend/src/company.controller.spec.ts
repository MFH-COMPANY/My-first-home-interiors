import { CompanyController } from './company.controller';

describe('CompanyController staff responses', () => {
  it('selects safe user fields and never requests passwordHash or sessions', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const controller = new CompanyController({ staffMembership: { findMany } } as any, { requirePermission: jest.fn().mockResolvedValue({ companyId: 'company-1' }) } as any);
    await controller.staff({ id: 'manager-1' });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ select: expect.objectContaining({ user: expect.objectContaining({ select: expect.not.objectContaining({ passwordHash: true, sessions: true }) }) }) }));
  });
});
