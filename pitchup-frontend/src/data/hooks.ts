import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getMyTeam } from '../api/team';
import { getMyMatches } from '../api/match';
import { getIncomingChallenges } from '../api/challenge';
import { toChallengeItem, toMyMatchItem, type ChallengeItem, type MyMatchItem } from './mappers';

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
const fetchMatches = async () => (await getMyMatches()).map(toMyMatchItem);
const fetchChallenges = async () => ((await getIncomingChallenges()) as any[]).map(toChallengeItem);

export function useMyTeam() {
  return useFocusedLoader<any>(fetchTeam, null);
}

export function useMyMatches() {
  return useFocusedLoader<MyMatchItem[]>(fetchMatches, []);
}

export function useIncomingChallenges() {
  return useFocusedLoader<ChallengeItem[]>(fetchChallenges, []);
}
