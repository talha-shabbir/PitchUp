import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { Chip, EmptyState, Screen, ScreenHeader, useToast } from '../../components/ui';
import { MyMatchCard } from '../../components/match/MyMatchCard';
import { updateMatchStatus, type MatchStatus } from '../../api/match';
import { useMyMatches, useMyTeam } from '../../data/hooks';
import { STATUS_LABEL, isActiveStatus } from '../../constants/matchStatus';
import { colors, spacing } from '../../theme';

type Filter = 'upcoming' | 'past';

export default function Matches() {
  const toast = useToast();
  const team = useMyTeam();
  const matches = useMyMatches();
  const [filter, setFilter] = useState<Filter>('upcoming');

  const list = useMemo(
    () => matches.data.filter((m) => (filter === 'upcoming' ? isActiveStatus(m.status) : !isActiveStatus(m.status))),
    [matches.data, filter],
  );

  const handleStatus = (id: string, status: MatchStatus) => {
    const destructive = status === 'CANCELLED';
    Alert.alert(
      destructive ? 'Cancel this match?' : `Mark as ${STATUS_LABEL[status]}?`,
      destructive ? 'Both teams will see the match as cancelled.' : undefined,
      [
        { text: 'Not now', style: 'cancel' },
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
        <Chip label="Upcoming" selected={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
        <Chip label="Past" selected={filter === 'past'} onPress={() => setFilter('past')} />
      </View>

      {matches.loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : matches.error ? (
        <EmptyState icon={CalendarDays} title="Couldn't load matches" message={matches.error} actionLabel="Try again" onAction={matches.reload} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={filter === 'upcoming' ? 'No upcoming matches' : 'No past matches yet'}
          message={
            filter === 'upcoming'
              ? 'Accepted challenges show up here. Find an opponent on the Home tab.'
              : 'Completed and cancelled matches will be listed here.'
          }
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
