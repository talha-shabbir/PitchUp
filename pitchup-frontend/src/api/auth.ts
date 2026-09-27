import { apiClient } from './client';

export function login(email: string, password: string) {
  return apiClient('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function signup(name: string, email: string, password: string) {
  return apiClient('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}