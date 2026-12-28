import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { AppText, Button, Chip } from '../ui';
import { colors, radius, spacing } from '../../theme';
import type { ExtraType, Player, WicketType } from '../../api/scoring';

const TYPES: { type: WicketType; label: string }[] = [
  { type: 'BOWLED', label: 'Bowled' },
  { type: 'CAUGHT', label: 'Caught' },
  { type: 'LBW', label: 'LBW' },
  { type: 'RUN_OUT', label: 'Run out' },
  { type: 'STUMPED', label: 'Stumped' },
  { type: 'HIT_WICKET', label: 'Hit wicket' },
];

// mirrors the server rule: what is possible on each kind of delivery
const allowed = (extra: ExtraType, type: WicketType) =>
  extra === 'NONE' ||
  (extra === 'WIDE' && ['RUN_OUT', 'STUMPED', 'HIT_WICKET'].includes(type)) ||
  type === 'RUN_OUT';

export interface WicketData {
  wicketType: WicketType;
  runs: number;
  dismissedId: string;
  fielderId?: string;
}

interface Props {
  visible: boolean;
  extraType: ExtraType;
  striker: Player | undefined;
  nonStriker: Player | undefined;
  fielders: Player[];
  /** not in the playing XI, but may be fielding for someone */
  substitutes: Player[];
  busy: boolean;
  onClose: () => void;
  onConfirm: (data: WicketData) => void;
}

export function WicketSheet({ visible, extraType, striker, nonStriker, fielders, substitutes, busy, onClose, onConfirm }: Props) {
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<WicketType | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [fielder, setFielder] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);

  const close = () => {
    setType(null);
    setDismissed(null);
    setFielder(null);
    setRuns(0);
    onClose();
  };

  const needsFielder = type === 'CAUGHT' || type === 'RUN_OUT' || type === 'STUMPED';
  const isRunOut = type === 'RUN_OUT';
  const dismissedId = isRunOut ? dismissed : striker?.id ?? null;
  const ready = !!type && !!dismissedId && (type !== 'STUMPED' || !!fielder);

  const confirm = () => {
    if (!type || !dismissedId) return;
    onConfirm({ wicketType: type, runs: isRunOut ? runs : 0, dismissedId, fielderId: fielder ?? undefined });
    setType(null);
    setDismissed(null);
    setFielder(null);
    setRuns(0);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.header}>
            <AppText variant="title" style={styles.flex}>
              Wicket{extraType !== 'NONE' ? ` (${extraType === 'WIDE' ? 'wide' : extraType === 'NO_BALL' ? 'no ball' : 'bye'})` : ''}
            </AppText>
            <Pressable onPress={close} hitSlop={10} style={styles.close}>
              <X size={18} color={colors.textDark} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <AppText variant="label" color={colors.text} style={styles.label}>
              How out?
            </AppText>
            <View style={styles.chips}>
              {TYPES.filter((t) => allowed(extraType, t.type)).map((t) => (
                <Chip
                  key={t.type}
                  label={t.label}
                  selected={type === t.type}
                  onPress={() => {
                    setType(t.type);
                    setFielder(null);
                  }}
                />
              ))}
            </View>

            {isRunOut ? (
              <>
                <AppText variant="label" color={colors.text} style={styles.label}>
                  Who is out?
                </AppText>
                <View style={styles.chips}>
                  {[striker, nonStriker].filter(Boolean).map((p) => (
                    <Chip key={p!.id} label={`${p!.name}${p === striker ? ' (striker)' : ''}`} selected={dismissed === p!.id} onPress={() => setDismissed(p!.id)} />
                  ))}
                </View>
                <AppText variant="label" color={colors.text} style={styles.label}>
                  Runs completed before the run out
                </AppText>
                <View style={styles.chips}>
                  {[0, 1, 2, 3].map((r) => (
                    <Chip key={r} label={String(r)} selected={runs === r} onPress={() => setRuns(r)} />
                  ))}
                </View>
              </>
            ) : type ? (
              <AppText variant="caption" color={colors.textMuted} style={styles.label}>
                {striker?.name} is out.
              </AppText>
            ) : null}

            {needsFielder ? (
              <>
                <AppText variant="label" color={colors.text} style={styles.label}>
                  {type === 'CAUGHT' ? 'Caught by (skip for caught & bowled)' : type === 'STUMPED' ? 'Wicket keeper' : 'Fielder (optional)'}
                </AppText>
                <View style={styles.chips}>
                  {fielders.map((f) => (
                    <Chip key={f.id} label={f.name} selected={fielder === f.id} onPress={() => setFielder(fielder === f.id ? null : f.id)} />
                  ))}
                  {substitutes.map((f) => (
                    <Chip key={f.id} label={`${f.name} (sub)`} selected={fielder === f.id} onPress={() => setFielder(fielder === f.id ? null : f.id)} />
                  ))}
                </View>
              </>
            ) : null}

            <Button title="Record wicket" variant="primary" onPress={confirm} disabled={!ready} loading={busy} style={styles.submit} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.sm,
    maxHeight: '88%',
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  flex: { flex: 1 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  submit: { marginTop: spacing.xs },
});
