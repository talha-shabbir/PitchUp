import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Building2, CalendarDays, MapPin, Send, X } from 'lucide-react-native';
import { AppText, Button, Chip, Input } from '../ui';
import { colors, radius, spacing } from '../../theme';
import { PREFERRED_FORMATS, formatLabels, type PreferredFormat } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels, type SkillLevel } from '../../constants/skills';

export interface HostMatchData {
  ground: string;
  city: string;
  matchDateTime: string;
  format: PreferredFormat;
  opponentLevel?: SkillLevel;
}

interface Props {
  visible: boolean;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (data: HostMatchData) => Promise<boolean>;
}

function defaultDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(15, 0, 0, 0);
  return d;
}

export function HostMatchSheet({ visible, submitting, onClose, onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const [ground, setGround] = useState('');
  const [city, setCity] = useState('');
  const [dateTime, setDateTime] = useState(defaultDate);
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [format, setFormat] = useState<PreferredFormat>(PREFERRED_FORMATS[0]);
  const [opponentLevel, setOpponentLevel] = useState<SkillLevel | null>(null);
  const [groundError, setGroundError] = useState<string | null>(null);

  const reset = () => {
    setGround('');
    setCity('');
    setDateTime(defaultDate());
    setFormat(PREFERRED_FORMATS[0]);
    setOpponentLevel(null);
    setGroundError(null);
  };

  const pickDateTime = () => {
    if (Platform.OS !== 'android') {
      setShowIosPicker((s) => !s);
      return;
    }
    DateTimePickerAndroid.open({
      value: dateTime,
      mode: 'date',
      minimumDate: new Date(),
      onValueChange: (_e, date) => {
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          onValueChange: (_t, time) => {
            const next = new Date(date);
            next.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setDateTime(next);
          },
        });
      },
    });
  };

  const handleSubmit = async () => {
    if (!ground.trim()) {
      setGroundError('Enter the ground or venue name');
      return;
    }
    const ok = await onSubmit({
      ground: ground.trim(),
      city: city.trim(),
      matchDateTime: dateTime.toISOString(),
      format,
      opponentLevel: opponentLevel ?? undefined,
    });
    if (ok) {
      reset();
      onClose();
    }
  };

  const dateLabel = dateTime.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="title">Host a match</AppText>
              <AppText variant="caption" color={colors.textMuted}>
                Post an open request that other teams can challenge.
              </AppText>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Close">
              <X size={18} color={colors.textDark} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Input
              label="Ground / venue"
              required
              icon={MapPin}
              placeholder="e.g. Model Town Ground"
              value={ground}
              onChangeText={(t) => {
                setGround(t);
                if (groundError) setGroundError(null);
              }}
              error={groundError}
            />
            <Input label="City" icon={Building2} placeholder="e.g. Lahore" value={city} onChangeText={setCity} />

            <AppText variant="label" color={colors.text} style={styles.label}>
              Date & time
            </AppText>
            <Pressable onPress={pickDateTime} style={styles.dateField} accessibilityRole="button">
              <CalendarDays size={18} color={colors.primary} />
              <AppText variant="body" style={styles.flex}>
                {dateLabel}
              </AppText>
              <AppText variant="label" color={colors.primary}>
                Change
              </AppText>
            </Pressable>
            {Platform.OS === 'ios' && showIosPicker ? (
              <DateTimePicker
                value={dateTime}
                mode="datetime"
                display="inline"
                minimumDate={new Date()}
                accentColor={colors.primary}
                onValueChange={(_e, date) => setDateTime(date)}
              />
            ) : null}

            <AppText variant="label" color={colors.text} style={styles.label}>
              Format
            </AppText>
            <View style={styles.chips}>
              {PREFERRED_FORMATS.map((f) => (
                <Chip key={f} label={formatLabels[f]} selected={format === f} onPress={() => setFormat(f)} />
              ))}
            </View>

            <AppText variant="label" color={colors.text} style={styles.label}>
              Looking for
            </AppText>
            <View style={styles.chips}>
              <Chip label="Any level" selected={opponentLevel === null} onPress={() => setOpponentLevel(null)} />
              {SKILL_LEVELS.map((level) => (
                <Chip
                  key={level}
                  label={skillLabels[level]}
                  selected={opponentLevel === level}
                  onPress={() => setOpponentLevel(level)}
                />
              ))}
            </View>

            <Button title="Publish match request" icon={Send} onPress={handleSubmit} loading={submitting} style={styles.submit} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
    maxHeight: '92%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.md },
  headerText: { flex: 1, gap: 4 },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { marginBottom: 8 },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  submit: { marginTop: spacing.xs, marginBottom: spacing.xs },
});
