import { apiClient } from './client';

export function login(email: string, password: string) {
  return apiClient('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

// Creates an unverified account; the backend emails a 6-digit code.
export function signup(name: string, email: string, password: string) {
  return apiClient('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

// Returns { access_token } when the code is right.
export function verifyEmail(email: string, code: string, password: string) {
  return apiClient('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email, code, password }),
  });
}

// Emails a reset code if the account exists (same reply either way).
export function forgotPassword(email: string) {
  return apiClient('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

// Returns { access_token } when the code is right.
export function resetPassword(email: string, code: string, newPassword: string) {
  return apiClient('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword }),
  });
}

export function resendCode(email: string) {
  return apiClient('/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}
