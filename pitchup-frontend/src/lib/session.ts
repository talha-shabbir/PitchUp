import { router } from 'expo-router';
import { clearToken, getToken } from '../storage/token';

export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please log in again.';

// The last token the server rejected. A screen often sends several requests at
// once and they all fail together; remembering the token means only the first
// failure logs the user out.
let endedToken: string | null = null;

/**
 * Called by the API client when the server rejects our login token: it expired,
 * the password was reset, or the account was suspended.
 * Forgets the token and sends the user to the login screen.
 */
export async function endSession(rejectedToken: string) {
  if (rejectedToken === endedToken) return;
  endedToken = rejectedToken;

  // A slow request from an old session must not log out a newer login.
  if ((await getToken()) !== rejectedToken) return;
  await clearToken();

  // Close any screens on top first, so "back" can't return to them.
  if (router.canDismiss()) router.dismissAll();
  router.replace({ pathname: '/login', params: { expired: '1' } });
}
