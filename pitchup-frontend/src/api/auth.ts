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

export function resendCode(email: string) {
  return apiClient('/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}
