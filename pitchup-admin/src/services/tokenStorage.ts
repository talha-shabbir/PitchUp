/**
 * Where the login token lives in the browser.
 *
 * The backend returns the token in the JSON body (not in a cookie), so the
 * website has to keep it somewhere. We use sessionStorage:
 *  - it is cleared when the tab/browser is closed (shorter exposure than localStorage);
 *  - JavaScript on the page can read it, exactly like localStorage, so the real
 *    protection is not having XSS bugs: we never use dangerouslySetInnerHTML.
 * The backend remains the real authority: it re-checks every request.
 */
const TOKEN_KEY = 'pitchup_admin_token'

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null // storage blocked (private mode / browser settings)
  }
}

export function setToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token)
  } catch {
    // If storage is blocked the user simply has to log in again after refresh.
  }
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // nothing to clear
  }
}

/**
 * Reads the `exp` (expiry) time inside a JWT WITHOUT verifying the signature.
 * This is only a convenience so the UI can skip a pointless request with an
 * obviously expired token. It is NOT a security check; the server decides.
 */
export function isTokenExpired(token: string, nowMs: number = Date.now()): boolean {
  try {
    const payloadPart = token.split('.')[1]
    if (!payloadPart) return true
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const payload = JSON.parse(atob(padded)) as { exp?: unknown }
    if (typeof payload.exp !== 'number') return false // no expiry claim: let the server decide
    return payload.exp * 1000 <= nowMs
  } catch {
    return true // unreadable token: treat as unusable
  }
}
