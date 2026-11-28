
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import * as nodemailer from 'nodemailer';
import { randomInt } from 'crypto';

@Injectable()
export class OtpService {
  private transporter: nodemailer.Transporter;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST'),
      port: Number(this.configService.get<string>('SMTP_PORT') ?? 587),
      secure: false,
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });
  }

  // Generate and send OTP
  async sendOtp(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.isVerified) {
      return {
        success: true,
        message: 'Email is already verified',
      };
    }

    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.oTP.deleteMany({
      where: { userId: user.id },
    });

    await this.prisma.oTP.create({
      data: {
        userId: user.id,
        code,
        expiresAt,
        attempts: 0,
      },
    });

    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('SMTP_USER'),
        to: email,
        subject: 'Your Signup Login Verification OTP',
        text: `Your verification OTP is ${code}. It expires in 5 minutes. Do not share it with anyone.`,
      });
    } catch {
      await this.prisma.oTP.deleteMany({
        where: { userId: user.id },
      });

      throw new InternalServerErrorException(
        'Unable to send OTP email. Please check email configuration.',
      );
    }

    return {
      success: true,
      message: 'OTP sent successfully to your email',
    };
  }

  // Verify OTP
  async verifyOtp(email: string, code: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.isVerified) {
      return {
        success: true,
        message: 'Email is already verified',
      };
    }

    const otpRecord = await this.prisma.oTP.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new NotFoundException(
        'OTP not found. Please request a new OTP.',
      );
    }

    if (otpRecord.attempts >= 5) {
      throw new BadRequestException(
        'Maximum OTP attempts reached. Please request a new OTP.',
      );
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      await this.prisma.oTP.delete({
        where: { id: otpRecord.id },
      });

      throw new BadRequestException(
        'OTP has expired. Please request a new OTP.',
      );
    }

    if (otpRecord.code !== code) {
      await this.prisma.oTP.update({
        where: { id: otpRecord.id },
        data: {
          attempts: { increment: 1 },
        },
      });

      throw new BadRequestException('Invalid OTP');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { isVerified: true },
      }),

      this.prisma.oTP.delete({
        where: { id: otpRecord.id },
      }),
    ]);

    return {
      success: true,
      message: 'Email verified successfully!',
    };
  }
}
