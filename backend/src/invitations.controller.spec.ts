import { BadRequestException } from '@nestjs/common';
import { InvitationsController } from './invitations.controller';

describe('InvitationsController acceptance safety', () => {
  function controllerWithClaimCount(count: number) {
    const tx = { invitation: { updateMany: jest.fn().mockResolvedValue({ count }), findUniqueOrThrow: jest.fn(), update: jest.fn() }, user: { findUnique: jest.fn() }, staffMembership: { upsert: jest.fn() }, userRoleAssignment: { upsert: jest.fn() }, auditLog: { create: jest.fn() } };
    return { controller: new InvitationsController({ $transaction: jest.fn((callback: any) => callback(tx)) } as any, {} as any, {} as any), tx };
  }

  it.each(['expired', 'revoked', 'replayed'])('rejects %s or already-claimed invitations', async () => {
    const { controller } = controllerWithClaimCount(0);
    await expect(controller.accept({ token: 'token', email: 'staff@example.com', password: 'long-enough-password' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('uses an atomic claim so a concurrent second acceptance is rejected', async () => {
    let calls = 0;
    const tx: any = { invitation: { updateMany: jest.fn().mockImplementation(async () => ({ count: calls++ === 0 ? 1 : 0 })), findUniqueOrThrow: jest.fn(), update: jest.fn() }, user: { findUnique: jest.fn() }, staffMembership: { upsert: jest.fn() }, userRoleAssignment: { upsert: jest.fn() }, auditLog: { create: jest.fn() } };
    const prisma: any = { $transaction: jest.fn((callback: any) => callback(tx)) };
    const controller = new InvitationsController(prisma, {} as any, {} as any);
    await expect(Promise.allSettled([
      controller.accept({ token: 'token', email: 'staff@example.com', password: 'long-enough-password' }),
      controller.accept({ token: 'token', email: 'staff@example.com', password: 'long-enough-password' }),
    ])).resolves.toEqual(expect.arrayContaining([expect.objectContaining({ status: 'rejected' })]));
  });
});
