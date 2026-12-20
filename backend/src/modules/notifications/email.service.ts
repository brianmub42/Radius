/**
 * Zero-dependency transactional email service for Radius.
 * Supports Resend (RESEND_API_KEY) and SendGrid (SENDGRID_API_KEY) out of the box.
 * Falls back cleanly to staging/test mode when no email provider key is configured.
 */
export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'sendgrid' | 'test_mode';
  error?: string;
}

export class EmailService {
  public static isConfigured(): boolean {
    if (process.env.NODE_ENV === 'test') return false;
    return Boolean(process.env.RESEND_API_KEY || process.env.SENDGRID_API_KEY);
  }

  public static async sendPasswordResetEmail(params: {
    to: string;
    name: string;
    code: string;
    expiresMinutes?: number;
  }): Promise<EmailSendResult> {
    const fromEmail = process.env.EMAIL_FROM || 'Radius Support <no-reply@radius.app>';
    const expiresMin = params.expiresMinutes ?? 10;
    const subject = `Your Radius password reset code: ${params.code}`;
    const text = [
      `Hi ${params.name || 'there'},`,
      '',
      `We received a request to reset your Radius password.`,
      `Your 6-digit verification code is: ${params.code}`,
      '',
      `This code expires in ${expiresMin} minutes.`,
      `If you didn't request this, you can safely ignore this email.`,
      '',
      '— The Radius Team',
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f8fafc; border-radius: 12px;">
        <div style="background: #0f172a; color: #ffffff; padding: 18px 20px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">Radius</h2>
          <p style="margin: 4px 0 0; color: #94a3b8; font-size: 12px;">Password Reset Verification</p>
        </div>
        <div style="background: #ffffff; padding: 24px 20px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="color: #334155; font-size: 14px; margin-top: 0;">Hi ${params.name || 'there'},</p>
          <p style="color: #475569; font-size: 14px;">Enter the 6-digit code below in the Radius app to reset your password:</p>
          <div style="background: #f0f9ff; border: 1px solid #7dd3fc; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">
            <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0369a1;">${params.code}</span>
          </div>
          <p style="color: #64748b; font-size: 12px; margin-bottom: 0;">This code expires in ${expiresMin} minutes. If you didn't request a password reset, you can safely ignore this email.</p>
        </div>
      </div>
    `;

    // 1. Resend API
    if (process.env.RESEND_API_KEY && process.env.NODE_ENV !== 'test') {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [params.to],
            subject,
            text,
            html,
          }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          return { sent: false, provider: 'resend', error: `Resend HTTP ${res.status}: ${errText}` };
        }
        return { sent: true, provider: 'resend' };
      } catch (err: any) {
        return { sent: false, provider: 'resend', error: err.message };
      }
    }

    // 2. SendGrid API
    if (process.env.SENDGRID_API_KEY && process.env.NODE_ENV !== 'test') {
      try {
        const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: params.to }] }],
            from: { email: fromEmail.includes('<') ? fromEmail.match(/<([^>]+)>/)?.[1] || 'no-reply@radius.app' : fromEmail },
            subject,
            content: [
              { type: 'text/plain', value: text },
              { type: 'text/html', value: html },
            ],
          }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          return { sent: false, provider: 'sendgrid', error: `SendGrid HTTP ${res.status}: ${errText}` };
        }
        return { sent: true, provider: 'sendgrid' };
      } catch (err: any) {
        return { sent: false, provider: 'sendgrid', error: err.message };
      }
    }

    // 3. Staging / Test Mode fallback
    return { sent: false, provider: 'test_mode' };
  }
}
