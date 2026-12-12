import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import { oversText } from '../../lib/stats';
import { formatDate } from '../../lib/format';
import type { FormEntry } from '../../api/stats';
import { colors, spacing } from '../../theme';

/** The player's last few matches: what they scored and took in each. */
export function RecentForm({ entries }: { entries: FormEntry[] }) {
  return (
    <Card padded={false}>
      {entries.map((e, i) => (
        <View key={e.matchId} style={[styles.row, i > 0 && styles.border]}>
          <View style={styles.flex}>
            <AppText variant="subheading" numberOfLines={1}>
              vs {e.opponent}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
              {formatDate(e.date)} · for {e.team}
            </AppText>
          </View>
          <View style={styles.figures}>
            {e.batting ? (
              <AppText variant="subheading">
                {e.batting.runs}
                {e.batting.isOut ? '' : '*'}
                <AppText variant="caption" color={colors.textMuted}>
                  {` (${e.batting.balls})`}
                </AppText>
              </AppText>
            ) : null}
            {e.bowling ? (
              <AppText variant="caption" color={colors.textMuted}>
                {`${e.bowling.wickets}/${e.bowling.runs} in ${oversText(e.bowling.balls)} ov`}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.sm, paddingVertical: 12 },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  flex: { flex: 1 },
  figures: { alignItems: 'flex-end', gap: 2 },
});
