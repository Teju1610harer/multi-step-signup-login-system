
import {
  Injectable,
  ConflictException,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { SignupDto } from './dto/signup.dto.js';
import { LoginDto } from './dto/login.dto.js';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // Step 1 - Signup
  async signup(signupDto: SignupDto) {
    const {
      fullName,
      email,
      mobile,
      dateOfBirth,
      gender,
      password,
      confirmPassword,
      bio,
    } = signupDto;

    if (password !== confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: {
        fullName,
        email,
        mobile,
        dob: new Date(dateOfBirth),
        gender,
        password: hashedPassword,
        bio,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isVerified: true,
        createdAt: true,
        tokenVersion: true,
      },
    });

    // Temporary JWT for document upload only (15 minutes)
    const uploadToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        tokenVersion: user.tokenVersion,
        tokenType: 'signup-upload',
      },
      {
        expiresIn: 15 * 60,
      },
    );

    return {
      success: true,
      message: 'Registration successful',
      user,
      uploadToken,
    };
  }

  // Step 2 - Upload documents
  async uploadDocuments(
    userId: number,
    files: Record<string, Express.Multer.File[]>,
    bio?: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const uploadedFiles = Object.entries(files).flatMap(
      ([type, fileList]) =>
        fileList.map((file) => ({
          userId,
          type,
          fileName: file.originalname,
          filePath: file.path,
        })),
    );

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { bio },
      }),
      this.prisma.document.createMany({
        data: uploadedFiles,
      }),
    ]);

    return {
      success: true,
      message: 'Documents uploaded successfully',
      uploadedFiles,
    };
  }

  // Login
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isVerified) {
      throw new UnauthorizedException(
        'Please verify your email before logging in',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      tokenVersion: user.tokenVersion,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      success: true,
      message: 'Login successful',
      accessToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        isVerified: user.isVerified,
      },
    };
  }

  // Secure Logout
async logout(userId: number) {
  await this.prisma.user.update({
    where: { id: userId },
    data: {
      tokenVersion: {
        increment: 1,
      },
    },
  });

  return {
    success: true,
    message: 'Logged out successfully',
  };
}
  // Get Profile
  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        gender: true,
        dob: true,
        bio: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      success: true,
      message: 'Profile fetched successfully',
      user,
    };
  }
}
