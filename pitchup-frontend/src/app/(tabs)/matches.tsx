import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { Chip, EmptyState, Screen, ScreenHeader, Segmented, SkeletonCards, useConfirm, useToast } from '../../components/ui';
import { CancelMatchSheet } from '../../components/match/CancelMatchSheet';
import { ChallengeList } from '../../components/match/ChallengeList';
import { MyMatchCard } from '../../components/match/MyMatchCard';
import { updateMatchStatus } from '../../api/match';
import { useIncomingChallenges, useMyMatches, useMyRequests, useMyTeam, useSentChallenges } from '../../data/hooks';
import { toHomePlace, type MyMatchItem } from '../../data/mappers';
import { isActiveStatus } from '../../constants/matchStatus';
import { spacing } from '../../theme';

type Filter = 'upcoming' | 'result' | 'played' | 'cancelled';

const FILTERS: Record<Filter, { label: string; includes: (m: MyMatchItem) => boolean; emptyTitle: string; emptyMessage: string }> = {
  upcoming: {
    label: 'Upcoming',
    includes: (m) => isActiveStatus(m.status) && !m.needsResult,
    emptyTitle: 'No upcoming matches',
    emptyMessage: 'Accepted challenges show up here. Find an opponent on the Home tab.',
  },
  result: {
    label: 'Needs result',
    includes: (m) => m.needsResult,
    emptyTitle: 'Nothing to add',
    emptyMessage: 'Matches whose time has passed without a result show up here.',
  },
  played: {
    label: 'Played',
    includes: (m) => m.status === 'COMPLETED',
    emptyTitle: 'No played matches yet',
    emptyMessage: 'Finished matches and their scorecards will be listed here.',
  },
  cancelled: {
    label: 'Cancelled',
    includes: (m) => m.status === 'CANCELLED',
    emptyTitle: 'No cancelled matches',
    emptyMessage: 'Matches that you or your opponent cancel will be listed here.',
  },
};

const isFilter = (value: unknown): value is Filter => typeof value === 'string' && value in FILTERS;

export default function Matches() {
  const toast = useToast();
  const confirm = useConfirm();
  const team = useMyTeam();
  const matches = useMyMatches();
  const requests = useMyRequests();
  const challenges = useIncomingChallenges();
  const sent = useSentChallenges();
  const [cancelling, setCancelling] = useState<MyMatchItem | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  // The selected list lives in the URL (/matches?filter=played or
  // ?filter=challenges), so other screens can open the one they need.
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: Filter = isFilter(params.filter) ? params.filter : 'upcoming';

  // only captains get challenges, so players see just their matches
  const canBeChallenged = team.loading || !!team.error || !!team.data;
  const showChallenges = canBeChallenged && params.filter === 'challenges';

  // only captains can look for opponents, so don't send players to do it
  const showPlayerHint = filter === 'upcoming' && !team.loading && !team.error && !team.data;

  const waiting = matches.data.filter(FILTERS.result.includes).length;

  const list = useMemo(() => {
    const items = matches.data.filter(FILTERS[filter].includes);
    // The server sends the earliest match first. That suits upcoming matches;
    // for finished ones the most recent should be on top.
    return filter === 'upcoming' ? items : items.reverse();
  }, [matches.data, filter]);

  const confirmMatch = async (match: MyMatchItem) => {
    const yes = await confirm({
      title: 'Confirm this match?',
      message: `${match.homeTeamName} will be told that you are coming.`,
      confirmLabel: 'Confirm',
      cancelLabel: 'Not now',
    });
    if (!yes) return;
    try {
      await updateMatchStatus(match.id, 'CONFIRMED');
      toast.success('Match confirmed');
    } catch (err: any) {
      toast.error('Could not confirm the match', err.message);
    }
    matches.reload();
  };

  const refreshChallenges = () => {
    void challenges.refresh();
    void sent.reload();
    void requests.reload();
  };

  return (
    <Screen
      inTabs
      refreshing={showChallenges ? challenges.refreshing : matches.refreshing}
      onRefresh={showChallenges ? refreshChallenges : matches.refresh}
    >
      <ScreenHeader title="Matches" />

      {canBeChallenged ? (
        <View style={styles.sections}>
          <Segmented
            options={[
              { key: 'matches', label: 'My matches' },
              { key: 'challenges', label: 'Challenges', count: challenges.data.length },
            ]}
            value={showChallenges ? 'challenges' : 'matches'}
            onChange={(s) => router.setParams({ filter: s === 'challenges' ? 'challenges' : 'upcoming' })}
          />
        </View>
      ) : null}

      {showChallenges ? (
        <ChallengeList requests={requests} challenges={challenges} sent={sent} home={toHomePlace(team.data)} onAccepted={matches.reload} />
      ) : (
        <>
          <View style={styles.tabs}>
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <Chip key={f} label={f === 'result' && waiting > 0 ? `${FILTERS[f].label} (${waiting})` : FILTERS[f].label} selected={filter === f} onPress={() => router.setParams({ filter: f })} />
            ))}
          </View>

          {matches.loading ? (
            <SkeletonCards />
          ) : matches.error ? (
            <EmptyState icon={CalendarDays} title="Couldn't load matches" message={matches.error} actionLabel="Try again" onAction={matches.reload} />
          ) : list.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={FILTERS[filter].emptyTitle}
              message={showPlayerHint ? 'Matches arranged by your team captain show up here.' : FILTERS[filter].emptyMessage}
              actionLabel={filter === 'upcoming' && team.data ? 'Find opponents' : undefined}
              onAction={filter === 'upcoming' && team.data ? () => router.push('/home') : undefined}
            />
          ) : (
            list.map((m) => (
              <MyMatchCard
                key={m.id}
                match={m}
                onConfirm={() => confirmMatch(m)}
                onCancel={() => {
                  setCancelling(m);
                  setCancelOpen(true);
                }}
              />
            ))
          )}
        </>
      )}

      {cancelling ? (
        <CancelMatchSheet
          key={cancelling.id}
          matchId={cancelling.id}
          visible={cancelOpen}
          started={cancelling.status === 'IN_PROGRESS'}
          onClose={() => setCancelOpen(false)}
          onCancelled={matches.reload}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { marginBottom: spacing.sm },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
});
