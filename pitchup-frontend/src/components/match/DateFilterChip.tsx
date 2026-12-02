import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, X } from 'lucide-react-native';
import { AppText } from '../ui';
import { colors, radius } from '../../theme';

interface Props {
  value: Date | null;
  onChange: (date: Date | null) => void;
}

export function DateFilterChip({ value, onChange }: Props) {
  const [showPicker, setShowPicker] = useState(false);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: value ?? new Date(),
        mode: 'date',
        onValueChange: (_event, date) => onChange(date),
      });
    } else {
      setShowPicker(true);
    }
  };

  const active = !!value;
  const label = value
    ? value.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : 'Any date';
  const fg = active ? '#FFFFFF' : colors.text;

  return (
    <View>
      <View style={styles.row}>
        <Pressable onPress={openPicker} style={[styles.chip, active && styles.chipActive]} accessibilityRole="button">
          <CalendarDays size={14} color={fg} />
          <AppText variant="captionMedium" color={fg}>
            {label}
          </AppText>
          {active ? (
            <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel="Clear date filter">
              <X size={14} color={fg} />
            </Pressable>
          ) : null}
        </Pressable>
      </View>

      {Platform.OS === 'ios' && showPicker ? (
        <DateTimePicker
          value={value ?? new Date()}
          mode="date"
          display="inline"
          accentColor={colors.primary}
          onValueChange={(_event, date) => {
            setShowPicker(false);
            onChange(date);
          }}
          onDismiss={() => setShowPicker(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
});
