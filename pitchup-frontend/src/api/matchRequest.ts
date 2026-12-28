import { apiClient } from './client';

export function getMatchRequests(date?: Date | null) {
  if (!date) return apiClient('/match-request');

  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

  return apiClient(
    `/match-request?dateFrom=${encodeURIComponent(from.toISOString())}&dateTo=${encodeURIComponent(to.toISOString())}`,
  );
}

export function createMatchRequest(
  teamId: string,
  data: {
    matchDateTime: string;
    ground: string;
    preferredFormat?: string;
    skillLevel?: string;
    city: string;
    area: string;
    mapsLink?: string;
  }
) {
  return apiClient(`/match-request/${teamId}`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}