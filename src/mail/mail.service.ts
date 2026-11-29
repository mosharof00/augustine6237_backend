import { MailerService } from '@nestjs-modules/mailer';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import appConfig from '../config/app.config';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @InjectQueue('mail-queue') private queue: Queue,
    private mailerService: MailerService,
  ) {}

  async sendMemberInvitation({ user, member, url }) {
    try {
      const from = `${process.env.APP_NAME} <${appConfig().mail.from}>`;
      const subject = `${user.fname} is inviting you to ${appConfig().app.name}`;

      await this.queue.add('sendMemberInvitation', {
        to: member.email,
        from: from,
        subject: subject,
        template: 'member-invitation',
        context: {
          user: user,
          member: member,
          url: url,
        },
      });
    } catch (error) {
      this.logger.error('Failed to queue member invitation', error);
    }
  }

  /** Send OTP immediately (sync) so auth verification is not blocked on workers. */
  async sendOtpCodeToEmail({
    name,
    email,
    otp,
    expiresInMinutes = 10,
  }: {
    name: string;
    email: string;
    otp: string;
    expiresInMinutes?: number;
  }) {
    const from = `"${process.env.APP_NAME || 'Meggram'}" <${appConfig().mail.from}>`;
    const subject = 'Your Meggram verification code';
    const context = {
      name,
      otp,
      expiresInMinutes,
      appName: process.env.APP_NAME || 'Meggram',
    };

    try {
      await this.mailerService.sendMail({
        to: email,
        from,
        subject,
        template: 'email-verification',
        context,
      });
      this.logger.log(`OTP email sent to ${email}`);
      return true;
    } catch (error) {
      this.logger.error(`Sync OTP send failed for ${email}`, error);
      // Fallback: queue for retry if SMTP blipped
      try {
        await this.queue.add('sendOtpCodeToEmail', {
          to: email,
          from,
          subject,
          template: 'email-verification',
          context,
        });
        this.logger.warn(`OTP email queued as fallback for ${email}`);
        return true;
      } catch (queueError) {
        this.logger.error(`OTP queue fallback failed for ${email}`, queueError);
        throw error;
      }
    }
  }

  async sendVerificationLink(params: {
    email: string;
    name: string;
    token: string;
    type: string;
  }) {
    try {
      const verificationLink = `${appConfig().app.client_app_url}/verify-email?token=${params.token}&email=${params.email}&type=${params.type}`;

      await this.queue.add('sendVerificationLink', {
        to: params.email,
        subject: 'Verify Your Email',
        template: './verification-link',
        context: {
          name: params.name,
          verificationLink,
        },
      });
    } catch (error) {
      this.logger.error('Failed to queue verification link', error);
    }
  }
}
