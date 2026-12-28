import { apiClient } from './client';

export function getMatchRequests(date?: Date | null) {
  if (!date) return apiClient('/match-request');

  const from = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const to = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

  return apiClient(
    `/match-request?dateFrom=${encodeURIComponent(from.toISOString())}&dateTo=${encodeURIComponent(to.toISOString())}`,
  );
}

/** My own requests that are still waiting for an opponent. */
export function getMyMatchRequests() {
  return apiClient('/match-request/mine');
}

export interface MatchRequestData {
  matchDateTime: string;
  ground: string;
  preferredFormat?: string;
  skillLevel?: string;
  city: string;
  area: string;
  mapsLink?: string;
}

export function createMatchRequest(teamId: string, data: MatchRequestData) {
  return apiClient(`/match-request/${teamId}`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Changes an open request; fields that are left out are emptied. */
export function updateMatchRequest(id: string, data: MatchRequestData) {
  return apiClient(`/match-request/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function cancelMatchRequest(id: string) {
  return apiClient(`/match-request/${id}`, { method: 'DELETE' });
}
