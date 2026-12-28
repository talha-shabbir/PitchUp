import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, Trophy } from 'lucide-react-native';
import { AppText, Avatar } from '../ui';
import type { Leaderboard } from '../../api/leaderboard';
import { colors, radius, shadow, spacing } from '../../theme';
import { describe, unitOf, type Row } from './describe';

const SOFT = 'rgba(255,255,255,0.82)';
const TITLES = { batters: 'Top batter', bowlers: 'Top bowler', teams: 'Top team' };

function headline(board: Leaderboard, shared: boolean) {
  const isTeam = board.list === 'teams';
  if (board.me?.rank === 1) {
    if (shared) return isTeam ? 'Your team shares the lead' : 'You share the lead';
    return isTeam ? 'Your team is leading' : "You're leading";
  }
  return shared ? 'Level at the top' : TITLES[board.list];
}

interface Props {
  board: Leaderboard;
  /** who is in first place: usually one, more when they are level */
  leaders: Row[];
  period: string;
  onPeriod: () => void;
}

/** First place, on green. Also holds the menu for the time period. */
export function LeaderCard({ board, leaders, period, onPeriod }: Props) {
  const only = leaders.length === 1 ? leaders[0] : null;
  const shared = board.top.filter((r) => r.rank === 1).length > 1;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Trophy size={16} color={SOFT} />
        <AppText variant="captionMedium" color={SOFT} style={styles.flex}>
          {headline(board, shared)}
        </AppText>
        <Pressable onPress={onPeriod} hitSlop={12} style={styles.menu} accessibilityRole="button" accessibilityLabel={`Time: ${period}`}>
          <AppText variant="captionMedium" color="#FFFFFF">
            {period}
          </AppText>
          <ChevronDown size={15} color="#FFFFFF" />
        </Pressable>
      </View>

      {leaders.map((row) => (
        <Leader key={row.id} row={row} list={board.list} big={!!only} />
      ))}

      {only ? (
        <View style={styles.facts}>
          {describe(board.list, only).facts.map((f) => (
            <AppText key={f} variant="caption" color={SOFT}>
              {f}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Leader({ row, list, big }: { row: Row; list: Leaderboard['list']; big: boolean }) {
  const { value, short } = describe(list, row);
  // alone, the details get their own line below; together they go under the name
  const under = [big ? null : short, row.city].filter(Boolean).join(' · ');
  const isTeam = list === 'teams';

  return (
    <Pressable
      disabled={isTeam}
      accessibilityRole={isTeam ? undefined : 'button'}
      onPress={() => router.push({ pathname: '/player/[userId]', params: { userId: row.id } })}
      style={({ pressed }) => [styles.leader, pressed && styles.pressed]}
    >
      <Avatar name={row.name} photo={'photo' in row ? row.photo : null} size={big ? 56 : 40} />
      <View style={styles.flex}>
        <AppText variant={big ? 'heading' : 'subheading'} color="#FFFFFF" numberOfLines={big ? 2 : 1}>
          {row.name}
        </AppText>
        {under ? (
          <AppText variant="caption" color={SOFT} numberOfLines={1}>
            {under}
          </AppText>
        ) : null}
      </View>
      <View style={styles.score}>
        <AppText variant={big ? 'display' : 'title'} color="#FFFFFF">
          {value}
        </AppText>
        <AppText variant="caption" color={SOFT}>
          {unitOf(list, value)}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.sm, gap: spacing.sm - 4, ...shadow.raised },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  leader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  score: { alignItems: 'flex-end' },
  facts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm - 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  pressed: { opacity: 0.8 },
  flex: { flex: 1 },
});
