import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

/**
 * Sends emails through Gmail's SMTP server using nodemailer.
 *
 * Needs MAIL_USER (the Gmail address) and MAIL_PASS (a Gmail *app password*,
 * not the normal account password) in .env. If they are missing we are in
 * development mode: the email is printed to the console instead of being sent,
 * so the app still works without Gmail set up.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const user = config.get<string>('MAIL_USER');
    const pass = config.get<string>('MAIL_PASS');
    this.from = `PitchUp <${user ?? 'no-reply@pitchup.local'}>`;

    this.transporter =
      user && pass
        ? nodemailer.createTransport({
            service: 'gmail', // nodemailer knows Gmail's host (smtp.gmail.com) and port
            auth: { user, pass },
          })
        : null;

    if (!this.transporter) {
      this.logger.warn(
        'MAIL_USER / MAIL_PASS not set: emails will be printed here instead of sent.',
      );
    }
  }

  async sendVerificationCode(to: string, name: string, code: string) {
    const subject = `${code} is your PitchUp verification code`;
    const text =
      `Hi ${name},\n\n` +
      `Your PitchUp verification code is: ${code}\n\n` +
      `It expires in 10 minutes. If you didn't create a PitchUp account, ignore this email.`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto">
        <h2 style="color:#1B5E20">Verify your email</h2>
        <p>Hi ${escapeHtml(name)},</p>
        <p>Enter this code in the PitchUp app to finish creating your account:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#111A14">${code}</p>
        <p style="color:#6B7A71">It expires in 10 minutes. If you didn't create a PitchUp account, ignore this email.</p>
      </div>`;

    if (!this.transporter) {
      this.logger.log(`[DEV EMAIL] to=${to} code=${code}`);
      return;
    }
    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      html,
    });
  }
}

// The user's name goes into HTML, so neutralise characters like < and >.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
