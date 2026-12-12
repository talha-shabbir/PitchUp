import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { OtpPurpose } from '../../generated/prisma/enums';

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

  /** Emails a 6-digit code, worded for what the code is for. */
  async sendCode(to: string, name: string, code: string, purpose: OtpPurpose) {
    const copy = COPY[purpose];
    const subject = `${code} is your PitchUp ${copy.subjectLabel}`;
    const text =
      `Hi ${name},\n\n` +
      `${copy.instruction} ${code}\n\n` +
      `It expires in 10 minutes. ${copy.ignore}`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto">
        <h2 style="color:#1B5E20">${copy.heading}</h2>
        <p>Hi ${escapeHtml(name)},</p>
        <p>${copy.instruction}</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#111A14">${code}</p>
        <p style="color:#6B7A71">It expires in 10 minutes. ${copy.ignore}</p>
      </div>`;

    if (!this.transporter) {
      this.logger.log(`[DEV EMAIL] ${purpose} to=${to} code=${code}`);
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

// The wording of each kind of code email.
const COPY: Record<
  OtpPurpose,
  { subjectLabel: string; heading: string; instruction: string; ignore: string }
> = {
  VERIFY_EMAIL: {
    subjectLabel: 'verification code',
    heading: 'Verify your email',
    instruction:
      'Enter this code in the PitchUp app to finish creating your account:',
    ignore: "If you didn't create a PitchUp account, ignore this email.",
  },
  RESET_PASSWORD: {
    subjectLabel: 'password reset code',
    heading: 'Reset your password',
    instruction: 'Enter this code in the PitchUp app to choose a new password:',
    ignore:
      "If you didn't ask to reset your password, ignore this email. Your password won't change.",
  },
};

// The user's name goes into HTML, so neutralise characters like < and >.
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
