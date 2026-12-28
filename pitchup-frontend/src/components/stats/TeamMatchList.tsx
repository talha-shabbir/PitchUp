import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppText, Badge, Card } from '../ui';
import type { BadgeTone } from '../ui/Badge';
import type { ResultLetter, TeamStats } from '../../api/stats';
import { formatDate } from '../../lib/format';
import { colors, spacing } from '../../theme';

const RESULT: Record<ResultLetter, { label: string; tone: BadgeTone }> = {
  W: { label: 'Won', tone: 'success' },
  L: { label: 'Lost', tone: 'danger' },
  T: { label: 'Tied', tone: 'neutral' },
};

/** Every match the team has played. Tapping one opens its scorecard. */
export function TeamMatchList({ results }: { results: TeamStats['record']['results'] }) {
  return (
    <Card padded={false}>
      {results.map((m, i) => (
        <Pressable
          key={m.matchId}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/match/[id]/scorecard', params: { id: m.matchId } })}
          style={({ pressed }) => [styles.row, i > 0 && styles.border, pressed && styles.pressed]}
        >
          <View style={styles.info}>
            <AppText variant="subheading" numberOfLines={1}>
              vs {m.opponent}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
              {[formatDate(m.date), m.resultText].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Badge label={RESULT[m.result].label} tone={RESULT[m.result].tone} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.sm, paddingVertical: 12 },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  pressed: { backgroundColor: colors.surface },
  info: { flex: 1 },
});
