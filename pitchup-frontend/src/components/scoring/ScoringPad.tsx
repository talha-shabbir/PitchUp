import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Bandage, Undo2 } from 'lucide-react-native';
import { AppText, Card } from '../ui';
import { haptics } from '../../lib/haptics';
import { colors, radius, spacing } from '../../theme';
import type { ExtraType } from '../../api/scoring';

const EXTRAS: { type: ExtraType; label: string }[] = [
  { type: 'WIDE', label: 'Wide' },
  { type: 'NO_BALL', label: 'No ball' },
  { type: 'BYE', label: 'Bye' },
  { type: 'LEG_BYE', label: 'Leg bye' },
];

interface Props {
  busy: boolean;
  onRuns: (runs: number, extraType: ExtraType) => void;
  onWicket: (extraType: ExtraType) => void;
  onRetire: () => void;
  onUndo: () => void;
}

export function ScoringPad({ busy, onRuns, onWicket, onRetire, onUndo }: Props) {
  const [extra, setExtra] = useState<ExtraType>('NONE');

  const hint =
    extra === 'NONE'
      ? 'Runs off the bat'
      : extra === 'WIDE'
        ? 'Wide: extra runs taken (0 = just the wide)'
        : extra === 'NO_BALL'
          ? 'No ball: runs off the bat'
          : `${extra === 'BYE' ? 'Byes' : 'Leg byes'}: runs taken`;

  const tapRuns = (runs: number) => {
    if (runs >= 4) haptics.strong();
    else haptics.tap();
    onRuns(runs, extra);
    setExtra('NONE');
  };

  return (
    <Card style={busy && styles.busy}>
      <View style={styles.extras}>
        {EXTRAS.map((e) => {
          const active = extra === e.type;
          return (
            <Pressable
              key={e.type}
              disabled={busy}
              onPress={() => setExtra(active ? 'NONE' : e.type)}
              style={[styles.extra, active && styles.extraActive]}
            >
              <AppText variant="label" color={active ? '#FFFFFF' : colors.text}>
                {e.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <AppText variant="caption" color={colors.textMuted} style={styles.hint}>
        {hint}
      </AppText>

      <View style={styles.grid}>
        {[0, 1, 2, 3, 4, 5, 6].map((r) => (
          <Pressable
            key={r}
            disabled={busy}
            onPress={() => tapRuns(r)}
            style={({ pressed }) => [styles.run, r < 4 ? styles.quarter : styles.third, (r === 4 || r === 6) && styles.boundary, pressed && styles.pressed]}
            accessibilityLabel={r === 1 ? '1 run' : `${r} runs`}
          >
            <AppText variant="title" color={r === 4 || r === 6 ? '#FFFFFF' : colors.textDark}>
              {r}
            </AppText>
          </Pressable>
        ))}
      </View>

      <View style={styles.bottom}>
        <Pressable
          disabled={busy}
          onPress={() => {
            haptics.tap();
            onWicket(extra);
            setExtra('NONE');
          }}
          style={({ pressed }) => [styles.wicket, pressed && styles.pressed]}
        >
          <AppText variant="button" color="#FFFFFF">
            Wicket
          </AppText>
        </Pressable>
        <Pressable disabled={busy} onPress={onUndo} style={({ pressed }) => [styles.undo, pressed && styles.pressed]}>
          <Undo2 size={18} color={colors.textDark} />
          <AppText variant="button">Undo</AppText>
        </Pressable>
      </View>
      <Pressable disabled={busy} onPress={onRetire} accessibilityRole="button" style={({ pressed }) => [styles.retire, pressed && styles.pressed]}>
        <Bandage size={18} color={colors.textDark} />
        <AppText variant="button">Retire a batter</AppText>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  busy: { opacity: 0.6 },
  extras: { flexDirection: 'row', gap: 6 },
  extra: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  extraActive: { backgroundColor: colors.warningText, borderColor: colors.warningText },
  hint: { marginTop: spacing.xs, marginBottom: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  run: {
    flexGrow: 1,
    height: 58,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // two rows: 0 1 2 3, then 4 5 6
  quarter: { flexBasis: '22%' },
  third: { flexBasis: '30%' },
  boundary: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.75 },
  bottom: { flexDirection: 'row', gap: 8, marginTop: 8 },
  wicket: {
    flex: 2,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retire: {
    height: 46,
    marginTop: 10,
    flexDirection: 'row',
    gap: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undo: {
    flex: 1,
    height: 52,
    flexDirection: 'row',
    gap: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
