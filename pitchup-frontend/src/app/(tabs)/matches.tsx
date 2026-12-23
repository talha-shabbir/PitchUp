import { useMemo } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { Chip, EmptyState, Screen, ScreenHeader, useToast } from '../../components/ui';
import { MyMatchCard } from '../../components/match/MyMatchCard';
import { updateMatchStatus, type MatchStatus } from '../../api/match';
import { useMyMatches, useMyTeam } from '../../data/hooks';
import type { MyMatchItem } from '../../data/mappers';
import { STATUS_LABEL, isActiveStatus } from '../../constants/matchStatus';
import { colors, spacing } from '../../theme';

type Filter = 'upcoming' | 'played' | 'cancelled';

const FILTERS: Record<Filter, { label: string; includes: (m: MyMatchItem) => boolean; emptyTitle: string; emptyMessage: string }> = {
  upcoming: {
    label: 'Upcoming',
    includes: (m) => isActiveStatus(m.status),
    emptyTitle: 'No upcoming matches',
    emptyMessage: 'Accepted challenges show up here. Find an opponent on the Home tab.',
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
  const team = useMyTeam();
  const matches = useMyMatches();
  // The selected list lives in the URL (/matches?filter=played), so other
  // screens can open the one they need.
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: Filter = isFilter(params.filter) ? params.filter : 'upcoming';

  const list = useMemo(() => {
    const items = matches.data.filter(FILTERS[filter].includes);
    // The server sends the earliest match first. That suits upcoming matches;
    // for finished ones the most recent should be on top.
    return filter === 'upcoming' ? items : items.reverse();
  }, [matches.data, filter]);

  const handleStatus = (id: string, status: MatchStatus) => {
    const destructive = status === 'CANCELLED';
    Alert.alert(
      destructive ? 'Cancel this match?' : 'Confirm this match?',
      destructive ? 'Both teams will see the match as cancelled.' : undefined,
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: destructive ? 'Cancel match' : 'Confirm',
          style: destructive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await updateMatchStatus(id, status);
              toast.success(`Match ${STATUS_LABEL[status].toLowerCase()}`);
              matches.reload();
            } catch (err: any) {
              toast.error('Could not update match', err.message);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen inTabs refreshing={matches.refreshing} onRefresh={matches.refresh}>
      <ScreenHeader title="Matches" subtitle="Your arranged fixtures and results." />

      <View style={styles.tabs}>
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Chip key={f} label={FILTERS[f].label} selected={filter === f} onPress={() => router.setParams({ filter: f })} />
        ))}
      </View>

      {matches.loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : matches.error ? (
        <EmptyState icon={CalendarDays} title="Couldn't load matches" message={matches.error} actionLabel="Try again" onAction={matches.reload} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={FILTERS[filter].emptyTitle}
          message={FILTERS[filter].emptyMessage}
          actionLabel={filter === 'upcoming' ? 'Find opponents' : undefined}
          onAction={filter === 'upcoming' ? () => router.push('/home') : undefined}
        />
      ) : (
        list.map((m) => <MyMatchCard key={m.id} match={m} myTeamId={team.data?.id} onStatusUpdate={handleStatus} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, marginBottom: spacing.sm },
  loader: { marginTop: spacing.lg },
});
