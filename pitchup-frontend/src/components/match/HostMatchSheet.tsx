import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarDays, Save, Send, X } from 'lucide-react-native';
import { AppText, Button, Chip } from '../ui';
import { PlaceFields } from '../location/PlaceFields';
import { checkPlace, tidyPlace, type Place, type PlaceErrors } from '../../lib/location';
import { colors, radius, spacing } from '../../theme';
import { PREFERRED_FORMATS, formatLabels, type PreferredFormat } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels, type SkillLevel } from '../../constants/skills';

export interface HostMatchData {
  place: Place;
  matchDateTime: string;
  format: PreferredFormat;
  opponentLevel?: SkillLevel;
}

export type HostMatchValues = Omit<HostMatchData, 'format'> & { format: PreferredFormat | null };

interface Props {
  visible: boolean;
  submitting?: boolean;
  /** my team's home ground, filled in to start with */
  home: Place;
  /** a request that is already posted, to change it */
  editing?: HostMatchValues;
  onClose: () => void;
  onSubmit: (data: HostMatchData) => Promise<boolean>;
}

function defaultDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(15, 0, 0, 0);
  return d;
}

export function HostMatchSheet({ visible, submitting, home, editing, onClose, onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [place, setPlace] = useState(editing?.place ?? home);
  const [dateTime, setDateTime] = useState(() => (editing ? new Date(editing.matchDateTime) : defaultDate()));
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [format, setFormat] = useState<PreferredFormat>(editing?.format ?? PREFERRED_FORMATS[0]);
  const [opponentLevel, setOpponentLevel] = useState<SkillLevel | null>(editing?.opponentLevel ?? null);
  const [errors, setErrors] = useState<PlaceErrors | null>(null);

  const reset = () => {
    setPlace(home);
    setDateTime(defaultDate());
    setFormat(PREFERRED_FORMATS[0]);
    setOpponentLevel(null);
    setErrors(null);
  };

  const atHome = home.ground !== '' && place.ground.trim() === home.ground;

  const changePlace = (next: Place) => {
    setErrors(null);
    // The home area and link belong to the home ground: with any other name
    // they would send the opponents to the wrong place.
    const wasHome = atHome;
    const isHome = home.ground !== '' && next.ground.trim() === home.ground;
    if (wasHome && !isHome) {
      next = {
        ...next,
        area: next.area === home.area ? '' : next.area,
        mapsLink: next.mapsLink === home.mapsLink ? '' : next.mapsLink,
      };
    } else if (!wasHome && isHome) {
      next = { ...next, area: next.area || home.area, mapsLink: next.mapsLink || home.mapsLink };
    }
    setPlace(next);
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
    const tidied = tidyPlace(place);
    const problems = checkPlace(tidied, true);
    if (problems) {
      setErrors(problems);
      scroll.current?.scrollTo({ y: 0 }); // these fields are at the top
      return;
    }
    const ok = await onSubmit({
      place: tidied,
      matchDateTime: dateTime.toISOString(),
      format,
      opponentLevel: opponentLevel ?? undefined,
    });
    if (ok) {
      if (!editing) reset();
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
              <AppText variant="title">{editing ? 'Edit match request' : 'Host a match'}</AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {editing
                  ? 'Teams that already challenged you will be told about the change.'
                  : 'Post an open request that other teams can challenge.'}
              </AppText>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Close">
              <X size={18} color={colors.textDark} />
            </Pressable>
          </View>

          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <PlaceFields
              groundLabel="Ground / venue"
              groundHint={atHome ? "Filled in from your team's home ground. Change it if you're playing somewhere else." : undefined}
              value={place}
              onChange={changePlace}
              errors={errors}
              required
            />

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

            <Button title={editing ? 'Save changes' : 'Publish match request'} icon={editing ? Save : Send} onPress={handleSubmit} loading={submitting} style={styles.submit} />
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
