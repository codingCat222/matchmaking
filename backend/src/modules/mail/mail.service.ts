import { Injectable, Logger } from '@nestjs/common';
import { buildAnnouncementEmail, buildWelcomeEmail } from './mail.templates';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private get appUrl() {
    return (process.env.FRONTEND_URL ?? 'https://frontend-alpha-ruby-48.vercel.app')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
  }

  private get flyerUrl() {
    return process.env.FLYER_IMAGE_URL || `${this.appUrl}/images/uniconnect-logo.jpg`;
  }

  private get fromAddress() {
    return process.env.MAIL_FROM || 'UniConnect <onboarding@resend.dev>';
  }

  async sendWelcomeEmail(to: string, fullName: string, departmentName?: string) {
    const email = buildWelcomeEmail({
      fullName,
      departmentName,
      appUrl: this.appUrl,
      flyerUrl: this.flyerUrl,
    });
    return this.sendRaw({ to, ...email });
  }

  async sendAnnouncementEmail(params: {
    to: string;
    recipientName?: string;
    subject: string;
    message: string;
    flyerUrl?: string;
  }) {
    const email = buildAnnouncementEmail({
      recipientName: params.recipientName,
      subject: params.subject,
      message: params.message,
      appUrl: this.appUrl,
      flyerUrl: params.flyerUrl || this.flyerUrl,
    });
    return this.sendRaw({ to: params.to, ...email });
  }

  private async sendRaw(payload: { to: string; subject: string; html: string; text: string }) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      this.logger.log(
        `[Mail dry-run] Set RESEND_API_KEY to send "${payload.subject}" to ${payload.to}`,
      );
      return { sent: false, dryRun: true, to: payload.to, subject: payload.subject };
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.fromAddress,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      this.logger.warn(`Resend email failed (${res.status}): ${JSON.stringify(data)}`);
      return { sent: false, error: data?.message || `HTTP ${res.status}` };
    }

    return { sent: true, id: data?.id };
  }
}
