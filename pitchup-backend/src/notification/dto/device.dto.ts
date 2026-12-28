import { Matches } from 'class-validator';

/** The address Expo gives a phone, e.g. ExponentPushToken[abc]. */
export class DeviceDto {
  @Matches(/^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/, {
    message: 'token must be an Expo push token',
  })
  token!: string;
}
