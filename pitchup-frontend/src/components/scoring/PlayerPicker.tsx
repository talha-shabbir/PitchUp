import React, { useState } from 'react';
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
  /** left out of the list, e.g. already at the crease */
  hiddenIds?: (string | null)[];
  disabledReason?: (id: string) => string | null;
  /** shown instead of the role, for players who can still be picked */
  note?: (id: string) => string | null;
  /** after a choice, show only that player with a Change button */
  collapsible?: boolean;
  onPick: (id: string) => void;
}

export function PlayerPicker({ title, subtitle, players, selectedId, hiddenIds = [], disabledReason, note, collapsible, onPick }: Props) {
  const [changing, setChanging] = useState(false);
  const collapsed = !!collapsible && !!selectedId && !changing;
  const shown = players.filter((p) => (collapsed ? p.id === selectedId : !hiddenIds.includes(p.id)));

  return (
    <Card padded={false} style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText variant="subheading">{title}</AppText>
          {subtitle ? (
            <AppText variant="caption" color={colors.textMuted}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {collapsed ? (
          <Pressable onPress={() => setChanging(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Change ${title.toLowerCase()}`}>
            <AppText variant="label" color={colors.primary}>
              Change
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {shown.map((p) => {
        const reason = disabledReason?.(p.id) ?? null;
        const selected = selectedId === p.id;
        return (
          <Pressable
            key={p.id}
            disabled={!!reason}
            onPress={() => {
              setChanging(false);
              onPick(p.id);
            }}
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
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.sm, paddingBottom: spacing.xs },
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
