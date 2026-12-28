import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getMyTeam, getTeamsPlayingIn, type Team } from '../api/team';
import { getTeamStats, type TeamStats } from '../api/stats';
import { getMyMatches } from '../api/match';
import { getMyMatchRequests } from '../api/matchRequest';
import { getOpenPosts, type OpenPost } from '../api/playerPost';
import { getIncomingChallenges, getSentChallenges } from '../api/challenge';
import { getRecommendedMatchRequests } from '../api/recommendation';
import {
  toChallengeItem,
  toMatchRequestItem,
  toMyMatchItem,
  toSentChallenge,
  type ChallengeItem,
  type MatchRequestItem,
  type MyMatchItem,
  type SentChallenge,
} from './mappers';
import { setWaitingChallenges } from './waitingChallenges';

// Loads data when the screen gains focus and exposes a manual reload
// (used for pull-to-refresh and after actions).
function useFocusedLoader<T>(fetcher: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'silent') => {
      if (mode === 'refresh') setRefreshing(true);
      try {
        setData(await fetcher());
        setError(null);
      } catch (err: any) {
        setError(err?.message || 'Something went wrong');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetcher],
  );

  useFocusEffect(
    useCallback(() => {
      void load('silent');
    }, [load]),
  );

  return {
    data,
    loading,
    refreshing,
    error,
    reload: () => load('silent'),
    refresh: () => load('refresh'),
  };
}

const fetchTeam = () => getMyTeam();
const fetchTeamsPlayingIn = () => getTeamsPlayingIn();
const fetchMatches = async () => (await getMyMatches()).map(toMyMatchItem);
const fetchMyRequests = async () => ((await getMyMatchRequests()) as any[]).map(toMatchRequestItem);
const fetchChallenges = async () => {
  const items = ((await getIncomingChallenges()) as any[]).map(toChallengeItem);
  setWaitingChallenges(items.length);
  return items;
};
const fetchSent = async () => ((await getSentChallenges()) as any[]).map(toSentChallenge);
const fetchPosts = () => getOpenPosts();
const fetchRecommendations = async () =>
  (await getRecommendedMatchRequests()).map((r) => ({
    item: toMatchRequestItem(r.matchRequest),
    score: r.score,
    reasons: r.reasons,
  }));

// The team the user captains. Hosting and challenging depend on this one.
export function useMyTeam() {
  return useFocusedLoader<any>(fetchTeam, null);
}

// Teams the user plays in for another captain. View only.
export function useTeamsPlayingIn() {
  return useFocusedLoader<Team[]>(fetchTeamsPlayingIn, []);
}

export function useTeamStats(teamId: string) {
  const fetcher = useCallback(() => getTeamStats(teamId), [teamId]);
  return useFocusedLoader<TeamStats | null>(fetcher, null);
}

export function useMyMatches() {
  return useFocusedLoader<MyMatchItem[]>(fetchMatches, []);
}

// My own open match requests. The home feed shows only other teams' requests.
export function useMyRequests() {
  return useFocusedLoader<MatchRequestItem[]>(fetchMyRequests, []);
}

export function useIncomingChallenges() {
  return useFocusedLoader<ChallengeItem[]>(fetchChallenges, []);
}

export function useSentChallenges() {
  return useFocusedLoader<SentChallenge[]>(fetchSent, []);
}

// Other teams that are short of players.
export function usePlayerPosts() {
  return useFocusedLoader<OpenPost[]>(fetchPosts, []);
}

export interface RecommendedItem {
  item: MatchRequestItem;
  score: number;
  reasons: string[];
}

// Top open match requests for the caller's team (6.3). Empty when they have no team.
export function useRecommendations() {
  return useFocusedLoader<RecommendedItem[]>(fetchRecommendations, []);
}
