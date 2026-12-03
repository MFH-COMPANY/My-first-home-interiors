import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { CatalogueVendorsController } from './catalogue-vendors.controller';

describe('Catalogue and vendor security boundaries', () => {
  it('rejects expired or reused vendor invitations atomically', async () => {
    const tx: any = { vendorInvitation: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } };
    const controller = new CatalogueVendorsController({ $transaction: jest.fn((callback: any) => callback(tx)) } as any, {} as any, {} as any, {} as any);
    await expect(controller.acceptInvitation({ token: 'expired', email: 'vendor@example.com', password: 'long-enough-password', name: 'Vendor' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.vendorInvitation.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: 'PENDING', expiresAt: expect.any(Object) }) }));
  });

  it('rejects vendor self-approval through the company approval permission boundary', async () => {
    const authorization = { requirePermission: jest.fn().mockRejectedValue(new ForbiddenException('Insufficient permissions')) };
    const controller = new CatalogueVendorsController({} as any, authorization as any, {} as any, {} as any);
    await expect(controller.review({ id: 'vendor-user' }, 'submission', true)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('verifies payment signatures and makes webhook processing idempotent', async () => {
    const payload = { id: 'evt-1', paymentId: 'payment-1', status: 'SUCCEEDED' }; const secret = 'test-secret';
    const prisma: any = { vendorPaymentWebhookEvent: { findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'event-1' }), create: jest.fn() }, vendorPayment: { findUnique: jest.fn().mockResolvedValue({ id: 'payment-1' }), update: jest.fn() } };
    const controller = new CatalogueVendorsController(prisma, {} as any, {} as any, { get: jest.fn().mockReturnValue(secret) } as any);
    const signature = createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
    await expect(controller.paymentWebhook('test-gateway', signature, payload)).resolves.toEqual({ received: true, duplicate: false });
    await expect(controller.paymentWebhook('test-gateway', signature, payload)).resolves.toEqual({ received: true, duplicate: true });
    await expect(controller.paymentWebhook('test-gateway', 'bad', payload)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.vendorPaymentWebhookEvent.create).toHaveBeenCalledTimes(1);
  });

  it('fails closed when payment provider configuration is absent', async () => {
    const controller = new CatalogueVendorsController({} as any, {} as any, {} as any, { get: jest.fn().mockReturnValue(undefined) } as any);
    await expect(controller.paymentWebhook('gateway', 'signature', { id: 'evt-2' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
