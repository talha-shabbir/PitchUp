import { apiClient } from './client';

// Shape returned by GET /recommendation/match-requests (6.3).
// matchRequest is the same object GET /match-request returns, so it goes
// through the same toMatchRequestItem mapper as the open-matches list.
export interface RawRecommendation {
  score: number;
  reasons: string[];
  matchRequest: any;
}

export function getRecommendedMatchRequests(): Promise<RawRecommendation[]> {
  return apiClient('/recommendation/match-requests');
}
