import { apiClient } from './client';

export function getMyTeam() {
  return apiClient('/team/mine');
}

export function createTeam(data: {
  name: string;
  homeGround?: string;
  city?: string;
  skillLevel?: string;
  preferredFormat?: string;
}) {
  return apiClient('/team', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}