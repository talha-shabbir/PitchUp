import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import { StatGrid } from './StatGrid';
import { statText } from '../../lib/stats';
import type { ResultLetter, TeamStats } from '../../api/stats';
import { colors, spacing } from '../../theme';

const RESULT_COLORS: Record<ResultLetter, { bg: string; fg: string }> = {
  W: { bg: colors.primaryLight, fg: colors.primaryDark },
  L: { bg: colors.dangerBg, fg: colors.error },
  T: { bg: colors.pillBg, fg: colors.textMuted },
};

const totalText = (t: { runs: number; wickets: number; overs: string } | null) =>
  t ? `${t.runs}/${t.wickets} (${t.overs})` : '—';

const RECENT_COUNT = 5;

/** Played / won / lost, recent results (newest on the left) and best/worst totals. */
export function TeamRecordCard({ record }: { record: TeamStats['record'] }) {
  const recent = record.results.slice(0, RECENT_COUNT);
  return (
    <Card style={styles.card}>
      <StatGrid
        items={[
          { label: 'Played', value: record.played },
          { label: 'Won', value: record.won },
          { label: 'Lost', value: record.lost },
          { label: 'Win %', value: record.winPercent === null ? '—' : `${statText(record.winPercent, 0)}%` },
        ]}
      />
      {recent.length ? (
        <View style={styles.form}>
          <AppText variant="caption" color={colors.textMuted}>
            Last {recent.length}
          </AppText>
          <View style={styles.dots}>
            {recent.map((r) => (
              <View key={r.matchId} style={[styles.dot, { backgroundColor: RESULT_COLORS[r.result].bg }]}>
                <AppText variant="label" color={RESULT_COLORS[r.result].fg}>
                  {r.result}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.totals}>
        <Total label="Highest total" value={totalText(record.highestTotal)} />
        <Total label="Lowest total" value={totalText(record.lowestTotal)} />
      </View>
    </Card>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.total}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="subheading">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  form: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  totals: { flexDirection: 'row', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  total: { flex: 1, gap: 2 },
});
