
import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseIntPipe,
  UseInterceptors,
  UploadedFiles,
  UseGuards,
  Req,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import { FileFieldsInterceptor } from '@nestjs/platform-express';

import { AuthService } from './auth.service.js';
import { OtpService } from './otp.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

import { SignupDto } from './dto/signup.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { DocumentDto } from './dto/document.dto.js';

import { uploadOptions } from './upload.config.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @Post('signup')
  async signup(@Body() signupDto: SignupDto) {
    return this.authService.signup(signupDto);
  }

  @Post('send-otp')
  async sendOtp(@Body('email') email: string) {
    return this.otpService.sendOtp(email);
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }


    // Secure Logout
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Req() request: any) {
    if (request.user.tokenType === 'signup-upload') {
      throw new UnauthorizedException(
        'Please login before logging out.',
      );
    }

    const userId = Number(request.user.sub);

    return this.authService.logout(userId);
  }
  @Post('verify-otp')
  async verifyOtp(@Body() verifyOtpDto: VerifyOtpDto) {
    return this.otpService.verifyOtp(
      verifyOtpDto.email,
      verifyOtpDto.otp,
    );
  }

  // Protected document upload
  @Post(':userId/documents')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'profilePhoto', maxCount: 1 },
        { name: 'identityDocument', maxCount: 1 },
        { name: 'addressProof', maxCount: 1 },
      ],
      uploadOptions,
    ),
  )
  async uploadDocuments(
    @Param('userId', ParseIntPipe) userId: number,
    @UploadedFiles()
    files: {
      profilePhoto?: Express.Multer.File[];
      identityDocument?: Express.Multer.File[];
      addressProof?: Express.Multer.File[];
    },
    @Body() documentDto: DocumentDto,
    @Req() request: any,
  ) {
    // Only temporary signup token is allowed here.
    if (request.user.tokenType !== 'signup-upload') {
      throw new ForbiddenException(
        'A valid signup upload token is required.',
      );
    }

    // Users can upload only to their own account.
    if (Number(request.user.sub) !== userId) {
      throw new ForbiddenException(
        'You can upload documents only to your own account.',
      );
    }

    return this.authService.uploadDocuments(
      userId,
      files,
      documentDto.bio,
    );
  }

  // Protected profile - normal login token only
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() request: any) {
    if (request.user.tokenType === 'signup-upload') {
      throw new UnauthorizedException(
        'Please login to access your profile.',
      );
    }

    const userId = Number(request.user.sub);

    return this.authService.getProfile(userId);
  }
}
