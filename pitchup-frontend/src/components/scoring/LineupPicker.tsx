import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Lock, Square, SquareCheck } from 'lucide-react-native';
import { AppText, Avatar, Card } from '../ui';
import { colors, spacing } from '../../theme';
import type { Player } from '../../api/scoring';
import { roleLabels, type PlayerRole } from '../../constants/roles';
import { MAX_PLAYERS } from '../../lib/lineup';

interface Props {
  title: string;
  /** everyone who may be picked */
  squad: Player[];
  selected: string[];
  /** already on the scorecard, so they can't be unticked */
  lockedIds?: string[];
  onChange: (ids: string[]) => void;
}

/** Tick who is playing. Stops at 11. */
export function LineupPicker({ title, squad, selected, lockedIds = [], onChange }: Props) {
  const full = selected.length >= MAX_PLAYERS;
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <Card padded={false} style={styles.card}>
      <View style={styles.head}>
        <AppText variant="subheading" style={styles.flex} numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="captionMedium" color={full ? colors.primary : colors.textMuted}>
          {selected.length} playing
        </AppText>
      </View>
      {squad.map((p) => {
        const ticked = selected.includes(p.id);
        const locked = ticked && lockedIds.includes(p.id);
        const disabled = locked || (!ticked && full);
        const Icon = locked ? Lock : ticked ? SquareCheck : Square;
        return (
          <Pressable
            key={p.id}
            disabled={disabled}
            onPress={() => toggle(p.id)}
            accessibilityRole="checkbox"
            accessibilityLabel={p.name}
            accessibilityState={{ checked: ticked, disabled }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed, !ticked && full && styles.dimmed]}
          >
            <Avatar name={p.name} photo={p.photo} size={34} />
            <View style={styles.flex}>
              <AppText variant="bodyMedium" numberOfLines={1}>
                {p.name}
              </AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {locked ? 'Already on the scorecard' : p.role ? roleLabels[p.role as PlayerRole] : 'Player'}
              </AppText>
            </View>
            <Icon size={20} color={ticked && !locked ? colors.primary : colors.textSubtle} />
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.sm },
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  pressed: { backgroundColor: colors.surface },
  dimmed: { opacity: 0.45 },
});
