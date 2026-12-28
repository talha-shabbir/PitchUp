import { StyleSheet, View } from 'react-native';
import { Trophy } from 'lucide-react-native';
import { AppText } from '../ui';
import type { MatchSummary } from '../../api/scoring';
import { colors, radius, spacing } from '../../theme';

/** Green banner at the top of a finished match: result, both totals and the toss. */
export function ResultBanner({ summary, winnerTeamId, subtitle }: { summary: MatchSummary; winnerTeamId: string | null; subtitle: string }) {
  return (
    <View style={styles.banner}>
      <View style={styles.resultRow}>
        <Trophy size={20} color="#FFFFFF" />
        <AppText variant="heading" color="#FFFFFF" style={styles.flex}>
          {summary.result ?? 'Match completed'}
        </AppText>
      </View>
      <AppText variant="caption" color="rgba(255,255,255,0.8)">
        {subtitle}
      </AppText>

      {summary.innings.length ? (
        <View style={styles.totals}>
          {summary.innings.map((inn) => {
            const won = inn.teamId === winnerTeamId;
            return (
              <View key={inn.teamId} style={styles.totalRow}>
                <AppText variant={won ? 'subheading' : 'body'} color="#FFFFFF" numberOfLines={1} style={styles.flex}>
                  {inn.team}
                </AppText>
                <AppText variant="heading" color="#FFFFFF">
                  {inn.score}
                </AppText>
                <AppText variant="caption" color="rgba(255,255,255,0.8)" style={styles.overs}>
                  ({inn.overs})
                </AppText>
              </View>
            );
          })}
        </View>
      ) : null}

      {summary.toss ? (
        <AppText variant="caption" color="rgba(255,255,255,0.8)">
          {summary.toss}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.primary, borderRadius: radius.default, padding: spacing.sm + 4, gap: 6 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  totals: {
    marginVertical: 6,
    paddingVertical: 10,
    gap: 6,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  overs: { width: 44, textAlign: 'right' },
});
