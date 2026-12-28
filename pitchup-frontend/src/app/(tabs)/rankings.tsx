import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ChevronDown, MapPin, Trophy, X } from 'lucide-react-native';
import { AppText, EmptyState, OptionSheet, Screen, ScreenHeader, Segmented } from '../../components/ui';
import { LeaderCard } from '../../components/leaderboard/LeaderCard';
import { PositionBar } from '../../components/leaderboard/PositionBar';
import { RankList } from '../../components/leaderboard/RankList';
import type { Row } from '../../components/leaderboard/describe';
import { getLeaderboard, type Leaderboard, type LeaderboardList, type LeaderboardPeriod } from '../../api/leaderboard';
import { CITIES, type City } from '../../constants/cities';
import { colors, spacing } from '../../theme';

const LISTS: { key: LeaderboardList; label: string }[] = [
  { key: 'batters', label: 'Batters' },
  { key: 'bowlers', label: 'Bowlers' },
  { key: 'teams', label: 'Teams' },
];
const PERIODS: { value: LeaderboardPeriod; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'year', label: 'This year' },
];
const PLACES: { value: City | null; label: string }[] = [
  { value: null, label: 'All cities' },
  ...CITIES.map((c) => ({ value: c, label: c })),
];

// with more than this many level in first place, the rest stay in the list
const MAX_LEADERS = 3;

export default function Rankings() {
  // starts with everyone in the app, all time; city and time narrow it down
  const [list, setList] = useState<LeaderboardList>('batters');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [city, setCity] = useState<City | null>(null);
  const [menu, setMenu] = useState<'city' | 'period' | null>(null);

  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    // after quick taps only the newest answer may be shown
    const request = ++latest.current;
    try {
      const next = await getLeaderboard(list, period, city);
      if (request !== latest.current) return;
      setBoard(next);
      setError(null);
    } catch (err: any) {
      if (request !== latest.current) return;
      setBoard(null);
      setError(err.message || 'Could not load the rankings');
    }
    setLoading(false);
    setRefreshing(false);
  }, [list, period, city]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const change = (apply: () => void) => {
    setLoading(true);
    apply();
  };

  const cityLabel = city ?? 'All cities';
  const rows = (board?.top ?? []) as Row[];
  const leaders = rows.filter((r) => r.rank === 1).slice(0, MAX_LEADERS);
  const others = rows.slice(leaders.length);

  return (
    <View style={styles.flex}>
      <Screen
        inTabs
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          void load();
        }}
      >
        <ScreenHeader
          title="Rankings"
          right={
            <Pressable onPress={() => setMenu('city')} hitSlop={12} style={styles.city} accessibilityRole="button" accessibilityLabel={`City: ${cityLabel}`}>
              <MapPin size={16} color={colors.primary} />
              <AppText variant="label" color={colors.primary}>
                {cityLabel}
              </AppText>
              <ChevronDown size={16} color={colors.primary} />
            </Pressable>
          }
        />
        <View style={styles.lists}>
          <Segmented options={LISTS} value={list} onChange={(l) => change(() => setList(l))} />
        </View>

        {board ? (
          // the old list stays, faded, until the new one arrives
          <View style={loading && styles.faded}>
            {rows.length === 0 ? (
              <NobodyYet
                board={board}
                onAllTime={() => change(() => setPeriod('all'))}
                onAllCities={() => change(() => setCity(null))}
              />
            ) : (
              <>
                <LeaderCard
                  board={board}
                  leaders={leaders}
                  period={PERIODS.find((p) => p.value === board.period)!.label}
                  onPeriod={() => setMenu('period')}
                />
                {others.length > 0 ? <RankList board={board} rows={others} /> : null}
              </>
            )}
          </View>
        ) : loading ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : (
          <EmptyState icon={X} title="Couldn't load the rankings" message={error ?? undefined} actionLabel="Try again" onAction={() => change(() => void load())} />
        )}
      </Screen>

      {board && rows.length > 0 ? <PositionBar board={board} /> : null}

      <OptionSheet
        visible={menu === 'city'}
        title="Show players and teams from"
        options={PLACES}
        value={city}
        onChange={(c) => change(() => setCity(c))}
        onClose={() => setMenu(null)}
      />
      <OptionSheet
        visible={menu === 'period'}
        title="Count matches from"
        options={PERIODS}
        value={period}
        onChange={(p) => change(() => setPeriod(p))}
        onClose={() => setMenu(null)}
      />
    </View>
  );
}

const NONE = {
  batters: 'Runs from scored matches will be ranked here.',
  bowlers: 'Wickets from scored matches will be ranked here.',
  teams: 'Teams will be ranked here after their first win.',
};

/** An empty list, with a way back to a wider one when a filter is on. */
function NobodyYet({ board, onAllTime, onAllCities }: { board: Leaderboard; onAllTime: () => void; onAllCities: () => void }) {
  const wider =
    board.period === 'year' ? { label: 'Show all time', go: onAllTime } : board.city ? { label: 'Show all cities', go: onAllCities } : null;
  const where = `${board.city ? ` in ${board.city}` : ''}${board.period === 'year' ? ' this year' : ''}`;
  return <EmptyState icon={Trophy} title={`Nobody ranked${where} yet`} message={NONE[board.list]} actionLabel={wider?.label} onAction={wider?.go} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34 },
  lists: { marginBottom: spacing.sm },
  faded: { opacity: 0.5 },
  loader: { marginTop: spacing.lg },
});
