import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Avatar, Card } from '../ui';
import type { Leaderboard } from '../../api/leaderboard';
import { colors, spacing } from '../../theme';
import { describe, type Row } from './describe';

/** Everyone below the leader. The user's own row is tinted. */
export function RankList({ board, rows }: { board: Leaderboard; rows: Row[] }) {
  return (
    <Card padded={false} style={styles.card}>
      {rows.map((r, i) => (
        <RankRow key={r.id} row={r} list={board.list} showCity={board.city === null} first={i === 0} />
      ))}
    </Card>
  );
}

function RankRow({ row, list, showCity, first }: { row: Row; list: Leaderboard['list']; showCity: boolean; first: boolean }) {
  const { value, short } = describe(list, row);
  const isTeam = list === 'teams'; // there is no public team page to open yet
  return (
    <Pressable
      disabled={isTeam}
      accessibilityRole={isTeam ? undefined : 'button'}
      style={({ pressed }) => [styles.row, !first && styles.border, row.mine && styles.mine, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/player/[userId]', params: { userId: row.id } })}
    >
      <AppText variant="label" color={colors.textMuted} align="center" style={styles.rank}>
        {row.rank}
      </AppText>
      <Avatar name={row.name} photo={'photo' in row ? row.photo : null} size={36} />
      <View style={styles.flex}>
        <AppText variant={row.mine ? 'subheading' : 'bodyMedium'} numberOfLines={1}>
          {row.mine && !isTeam ? `${row.name} (you)` : row.name}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
          {showCity && row.city ? `${short} · ${row.city}` : short}
        </AppText>
      </View>
      <AppText variant="heading">{value}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // clips the tint of the first and last row to the round corners
  card: { marginTop: spacing.sm - 4, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: spacing.xs, paddingRight: spacing.sm, paddingVertical: 10 },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  rank: { minWidth: 28 },
  mine: { backgroundColor: colors.primaryLight },
  pressed: { opacity: 0.7 },
  flex: { flex: 1 },
});
