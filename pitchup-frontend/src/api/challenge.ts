import { apiClient } from './client';

export function sendChallenge(matchRequestId: string, challengingTeamId: string) {
  return apiClient(`/challenge/${matchRequestId}/${challengingTeamId}`, {
    method: 'POST',
  });
}