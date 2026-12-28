import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { AppText, Avatar, Card } from '../ui';
import { colors, spacing } from '../../theme';
import type { Player } from '../../api/scoring';
import { roleLabels, type PlayerRole } from '../../constants/roles';

interface Props {
  title: string;
  subtitle?: string;
  players: Player[];
  selectedId?: string | null;
  disabledIds?: (string | null)[];
  disabledReason?: (id: string) => string | null;
  /** shown instead of the role, for players who can still be picked */
  note?: (id: string) => string | null;
  onPick: (id: string) => void;
}

export function PlayerPicker({ title, subtitle, players, selectedId, disabledIds = [], disabledReason, note, onPick }: Props) {
  return (
    <Card padded={false} style={styles.card}>
      <View style={styles.head}>
        <AppText variant="subheading">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textMuted}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {players.map((p) => {
        const reason = disabledReason?.(p.id) ?? (disabledIds.includes(p.id) ? 'Unavailable' : null);
        const selected = selectedId === p.id;
        return (
          <Pressable
            key={p.id}
            disabled={!!reason}
            onPress={() => onPick(p.id)}
            style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed, reason && styles.disabled]}
          >
            <Avatar name={p.name} photo={p.photo} size={34} />
            <View style={styles.flex}>
              <AppText variant="bodyMedium" numberOfLines={1}>
                {p.name}
              </AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {reason ?? note?.(p.id) ?? (p.role ? roleLabels[p.role as PlayerRole] : 'Player')}
              </AppText>
            </View>
            {selected ? <Check size={18} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4, overflow: 'hidden' },
  head: { padding: spacing.sm, paddingBottom: spacing.xs, gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  selected: { backgroundColor: colors.primaryLight },
  pressed: { backgroundColor: colors.surface },
  disabled: { opacity: 0.45 },
  flex: { flex: 1 },
});
