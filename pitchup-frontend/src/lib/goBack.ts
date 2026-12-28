import { router } from 'expo-router';

/**
 * Back to the previous screen. A screen opened straight from a link has none,
 * so go to the start screen, which picks home or login.
 */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
