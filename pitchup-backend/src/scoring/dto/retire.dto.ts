import { IsBoolean, IsOptional, IsString } from 'class-validator';

// A batsman at the crease who leaves without being dismissed by a ball.
export class RetireDto {
  @IsString()
  batsmanId!: string;

  // true = retired out (a wicket); otherwise retired hurt, and they may return
  @IsOptional()
  @IsBoolean()
  isOut?: boolean;
}
