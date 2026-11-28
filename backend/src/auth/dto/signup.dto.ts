
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  Matches,
  IsDateString,
  IsIn,
  IsOptional,
} from 'class-validator';

export class SignupDto {
  @IsString()
  @MinLength(3)
  @IsNotEmpty()
  fullName: string;

  @IsEmail()
  email: string;

  @Matches(/^[6-9]\d{9}$/, {
    message: 'Please enter a valid 10-digit Indian mobile number',
  })
  mobile: string;

  @IsDateString()
  dateOfBirth: string;

  @IsIn(['Male', 'Female', 'Other'])
  gender: string;

  @MinLength(8)
  password: string;

  @IsNotEmpty()
  confirmPassword: string;

  @IsOptional()
  @IsString()
  bio?: string;
}
