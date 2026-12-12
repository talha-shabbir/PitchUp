/**
 * Holds the email + password between "Create account"/"Log in" and the
 * "Enter code" screen, because the backend needs the password again to finish
 * verifying (see VerifyEmailDto on the backend for why).
 *
 * It lives only in memory, never on disk and never in the URL. If the app is
 * restarted it is gone, and the verify screen sends the user back to log in,
 * which fills it again.
 */
type Pending = { email: string; password: string };

let pending: Pending | null = null;

export const pendingVerification = {
  set(value: Pending) {
    pending = value;
  },
  get(): Pending | null {
    return pending;
  },
  clear() {
    pending = null;
  },
};
