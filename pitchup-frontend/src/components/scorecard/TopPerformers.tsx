import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import type { MatchSummary, PerformerLine } from '../../api/scoring';
import { colors, spacing } from '../../theme';

/** Best two batters and bowlers of each side. */
export function TopPerformers({ sides }: { sides: MatchSummary['topPerformers'] }) {
  return (
    <View style={styles.wrap}>
      {sides.map((side) => (
        <Card key={side.teamId}>
          <AppText variant="subheading" style={styles.team}>
            {side.team}
          </AppText>
          <Column title="Batting" lines={side.batters} />
          <Column title="Bowling" lines={side.bowlers} />
        </Card>
      ))}
    </View>
  );
}

function Column({ title, lines }: { title: string; lines: PerformerLine[] }) {
  if (!lines.length) return null;
  return (
    <View style={styles.column}>
      <AppText variant="overline" color={colors.textMuted}>
        {title}
      </AppText>
      {lines.map((l) => (
        <View key={l.memberId} style={styles.line}>
          <AppText variant="body" numberOfLines={1} style={styles.flex}>
            {l.name}
          </AppText>
          <AppText variant="subheading">{l.text}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm - 4 },
  team: { marginBottom: 4 },
  column: { marginTop: 8, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
});
