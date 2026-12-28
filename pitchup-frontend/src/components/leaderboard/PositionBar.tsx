import { StyleSheet, View } from 'react-native';
import { AppText } from '../ui';
import type { Leaderboard } from '../../api/leaderboard';
import { colors, spacing } from '../../theme';
import { describe, ordinal, unitOf } from './describe';

const HOW_TO_START = {
  batters: 'Score runs in a scored match to get ranked.',
  bowlers: 'Take a wicket in a scored match to get ranked.',
  teams: 'Win a match with a team to get ranked.',
};

/**
 * Where the user stands, fixed above the tab bar. Hidden in first place, which
 * the green card already says, and in a city list the user isn't part of.
 */
export function PositionBar({ board }: { board: Leaderboard }) {
  const { me, list } = board;

  if (!me) {
    if (board.city !== null) return null;
    return (
      <View style={styles.bar}>
        <View style={styles.flex}>
          <AppText variant="subheading">{"You're not ranked yet"}</AppText>
          <AppText variant="caption" color={colors.text}>
            {HOW_TO_START[list]}
          </AppText>
        </View>
      </View>
    );
  }
  if (!me.next) return null;

  const { rank, gap } = me.next;
  return (
    <View style={styles.bar}>
      <AppText variant="heading" color={colors.primary} style={styles.rank} align="center">
        {me.rank}
      </AppText>
      <View style={styles.flex}>
        <AppText variant="subheading" numberOfLines={1}>
          {list === 'teams' ? me.name : 'Your position'}
        </AppText>
        <AppText variant="caption" color={colors.text}>
          {gap > 0 ? `${gap} ${unitOf(list, gap)} behind ${ordinal(rank)}` : `Level on ${unitOf(list, 2)} with ${ordinal(rank)}`}
        </AppText>
      </View>
      <AppText variant="heading">{describe(list, me).value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.primaryLight,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  rank: { minWidth: 28 },
  flex: { flex: 1 },
});
