import { apiClient } from './client';

export function getMyProfile() {
  return apiClient('/user/me');
}

export function updateMyProfile(data: {
  role?: string;
  skillLevel?: string;
  preferredFormat?: string;
  city?: string;
  phone?: string;
}) {
  return apiClient('/user', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
