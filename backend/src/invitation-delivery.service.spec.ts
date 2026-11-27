import { ServiceUnavailableException } from '@nestjs/common';
import { InvitationDeliveryService } from './invitation-delivery.service';

describe('InvitationDeliveryService', () => {
  it('fails closed in production when no delivery integration is configured', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const service = new InvitationDeliveryService({ get: jest.fn().mockReturnValue(undefined) } as any);
      await expect(service.deliver({ invitationId: 'i1', email: 'staff@example.com', companyId: 'c1', role: 'MANAGER', token: 'raw-token', expiresAt: new Date() })).rejects.toBeInstanceOf(ServiceUnavailableException);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
