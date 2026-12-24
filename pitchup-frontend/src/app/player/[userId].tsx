import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { UserX } from 'lucide-react-native';
import { AppText, EmptyState, Screen, ScreenHeader } from '../../components/ui';
import { PlayerPhoto } from '../../components/profile/PlayerPhoto';
import { CareerStats } from '../../components/stats';
import { getPlayerStats, type PlayerStats } from '../../api/stats';
import { roleLabels } from '../../constants/roles';
import { colors, spacing } from '../../theme';

/** Any registered player's career stats, opened from a team's leaders list. */
export default function PlayerScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setStats(await getPlayerStats(userId));
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Could not load player');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const p = stats?.player;
  const summary = [p?.role ? roleLabels[p.role as keyof typeof roleLabels] : null, p?.city].filter(Boolean).join(' · ');

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <ScreenHeader title="Player" back />
      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : !stats || !p ? (
        <EmptyState icon={UserX} title="Player not found" message={error ?? 'This player could not be loaded.'} />
      ) : (
        <>
          <View style={styles.identity}>
            <PlayerPhoto name={p.name} photo={p.photo} />
            <View style={styles.identityText}>
              <AppText variant="display" numberOfLines={1}>
                {p.name}
              </AppText>
              {summary ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {summary}
                </AppText>
              ) : null}
            </View>
          </View>
          <CareerStats stats={stats} emptyMessage={`${p.name} hasn't played a completed match yet.`} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  identityText: { flex: 1, gap: 4 },
});
