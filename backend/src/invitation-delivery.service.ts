import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class InvitationDeliveryService {
  constructor(private config: ConfigService) {}

  async deliver(input: { invitationId: string; email: string; companyId: string; role: string; token: string; expiresAt: Date }) {
    const webhook = this.config.get<string>('INVITATION_NOTIFICATION_WEBHOOK_URL');
    if (!webhook) throw new ServiceUnavailableException('Invitation delivery is not configured');
    try {
      const response = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(this.config.get<string>('INVITATION_NOTIFICATION_TOKEN') ? { Authorization: `Bearer ${this.config.get<string>('INVITATION_NOTIFICATION_TOKEN')}` } : {}) },
        body: JSON.stringify({ event: 'staff.invitation.created', invitation: input }),
      });
      if (!response.ok) throw new Error(`Notification webhook returned ${response.status}`);
    } catch {
      throw new ServiceUnavailableException('Invitation delivery failed');
    }
  }

  async deliverVendor(input: { invitationId: string; email: string; companyId: string; vendorId: string; token: string; expiresAt: Date }) {
    const webhook = this.config.get<string>('INVITATION_NOTIFICATION_WEBHOOK_URL');
    if (!webhook) throw new ServiceUnavailableException('Invitation delivery is not configured');
    try {
      const response = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(this.config.get<string>('INVITATION_NOTIFICATION_TOKEN') ? { Authorization: `Bearer ${this.config.get<string>('INVITATION_NOTIFICATION_TOKEN')}` } : {}) },
        body: JSON.stringify({ event: 'vendor.invitation.created', invitation: input }),
      });
      if (!response.ok) throw new Error(`Notification webhook returned ${response.status}`);
    } catch {
      throw new ServiceUnavailableException('Invitation delivery failed');
    }
  }
}
