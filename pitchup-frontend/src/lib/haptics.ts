import * as Haptics from 'expo-haptics';

// Small vibrations. A phone without them, or with them turned off, just skips it.
const quietly = (vibration: Promise<void>) => void vibration.catch(() => {});

export const haptics = {
  tap: () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  strong: () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  success: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
