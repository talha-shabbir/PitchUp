import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import type { Fact } from '../../api/analysis';
import { colors, spacing } from '../../theme';

/** The plain numbers of one side of the game, one per row. */
export function FactsCard({ title, facts }: { title: string; facts: Fact[] }) {
  if (facts.length === 0) return null;
  return (
    <Card style={styles.card}>
      <AppText variant="subheading" style={styles.title}>
        {title}
      </AppText>
      {facts.map((f) => (
        <View key={f.id} style={styles.row}>
          <View style={styles.label}>
            <AppText variant="body">{f.label}</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {f.note}
            </AppText>
          </View>
          <AppText variant="heading">{f.value}</AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  title: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.divider },
  label: { flex: 1 },
});
