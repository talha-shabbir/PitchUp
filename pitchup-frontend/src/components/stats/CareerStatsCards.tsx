import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import { StatGrid } from './StatGrid';
import { figuresText, highestText, statText } from '../../lib/stats';
import type { BattingStats, BowlingStats } from '../../api/stats';
import { colors, spacing } from '../../theme';

function CardTitle({ title, meta }: { title: string; meta: string }) {
  return (
    <View style={styles.title}>
      <AppText variant="subheading">{title}</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {meta}
      </AppText>
    </View>
  );
}

export function BattingStatsCard({ stats }: { stats: BattingStats }) {
  return (
    <Card style={styles.card}>
      <CardTitle title="Batting" meta={`${stats.innings} innings · ${stats.notOuts} not out`} />
      <StatGrid
        items={[
          { label: 'Runs', value: stats.runs },
          { label: 'Average', value: statText(stats.average) },
          { label: 'Strike rate', value: statText(stats.strikeRate) },
          { label: 'Highest', value: highestText(stats.highest) },
          { label: 'Balls', value: stats.balls },
          { label: '4s', value: stats.fours },
          { label: '6s', value: stats.sixes },
          { label: '50s / 100s', value: `${stats.fifties} / ${stats.hundreds}` },
        ]}
      />
    </Card>
  );
}

export function BowlingStatsCard({ stats }: { stats: BowlingStats }) {
  return (
    <Card style={styles.card}>
      <CardTitle title="Bowling" meta={`${stats.innings} innings · ${stats.overs} overs`} />
      <StatGrid
        items={[
          { label: 'Wickets', value: stats.wickets },
          { label: 'Economy', value: statText(stats.economy) },
          { label: 'Average', value: statText(stats.average) },
          { label: 'Best', value: figuresText(stats.best) },
          { label: 'Runs', value: stats.runs },
          { label: 'Strike rate', value: statText(stats.strikeRate) },
          { label: 'Maidens', value: stats.maidens },
          { label: '3w / 5w', value: `${stats.threeWickets} / ${stats.fiveWickets}` },
        ]}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  title: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: spacing.sm },
});
