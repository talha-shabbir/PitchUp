import { IsEmail, IsString, Matches } from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class VerifyEmailDto {
  @NormalizeEmail()
  @IsEmail()
  email!: string;

  @Matches(/^\d{6}$/, { message: 'The code must be 6 digits' })
  code!: string;

  // The password is checked too. Without it, someone could re-sign-up with
  // your email and a password of their own. You'd then type the code from
  // your inbox and unknowingly activate THEIR password on your account.
  @IsString()
  password!: string;
}
