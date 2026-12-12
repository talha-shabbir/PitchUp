import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class ResetPasswordDto {
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @Matches(/^\d{6}$/, { message: 'The code must be 6 digits' })
  code!: string;

  // Same rules as the sign-up password.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword!: string;
}
