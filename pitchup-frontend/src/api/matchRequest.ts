import { apiClient } from './client';

export function getMatchRequests() {
  return apiClient('/match-request');
}

export function createMatchRequest(
  teamId: string,
  data: {
    matchDateTime: string;
    ground: string;
    preferredFormat?: string;
    skillLevel?: string;
    city?: string;
  }
) {
  return apiClient(`/match-request/${teamId}`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}