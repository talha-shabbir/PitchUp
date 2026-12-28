import { apiClient } from './client';

export function sendChallenge(matchRequestId: string, challengingTeamId: string) {
  return apiClient(`/challenge/${matchRequestId}/${challengingTeamId}`, {
    method: 'POST',
  });
}

export function getIncomingChallenges() {
  return apiClient('/challenge/incoming');
}

export function acceptChallenge(challengeId: string) {
  return apiClient(`/challenge/${challengeId}/accept`, { method: 'PATCH' });
}

export function rejectChallenge(challengeId: string) {
  return apiClient(`/challenge/${challengeId}/reject`, { method: 'PATCH' });
}

/** Challenges my team sent that are still waiting or were declined. */
export function getSentChallenges() {
  return apiClient('/challenge/sent');
}

export function withdrawChallenge(challengeId: string) {
  return apiClient(`/challenge/${challengeId}`, { method: 'DELETE' });
}
