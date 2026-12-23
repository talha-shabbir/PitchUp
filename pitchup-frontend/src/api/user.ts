import { File } from 'expo-file-system';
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

/** Uploads a photo saved on the phone and returns its new file name. */
export function uploadMyPhoto(uri: string): Promise<{ photo: string }> {
  const form = new FormData();
  form.append('photo', new File(uri));
  return apiClient('/user/photo', { method: 'POST', body: form });
}

export function removeMyPhoto(): Promise<{ photo: null }> {
  return apiClient('/user/photo', { method: 'DELETE' });
}
