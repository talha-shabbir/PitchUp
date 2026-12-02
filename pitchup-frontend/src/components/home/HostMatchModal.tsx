import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { colors, spacing, radius } from '../../theme';
import { PREFERRED_FORMATS } from '../../constants/formats';
import type { PreferredFormat } from '../../constants/formats';
import { SKILL_LEVELS, skillLabels, type SkillLevel } from '../../constants/skills';


interface HostMatchModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (matchData: {
    ground: string;
    city: string;
    matchDateTime: string;
    format: string;
    opponentLevel?: SkillLevel;
  }) => void;
}

export const HostMatchModal: React.FC<HostMatchModalProps> = ({
  visible,
  onClose,
  onSubmit,
}) => {
  const [ground, setGround] = useState('');
  const [city, setCity] = useState('');
  const [dateTime, setDateTime] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [format, setFormat] = useState<PreferredFormat>(PREFERRED_FORMATS[0]);
  const [opponentLevel, setOpponentLevel] = useState<SkillLevel | null>(null);

  const handleSubmit = () => {
    if (!ground.trim()) {
      Alert.alert('Missing Details', 'Please fill in the ground name.');
      return;
    }

    onSubmit({
      ground: ground.trim(),
      city: city.trim(),
      matchDateTime: dateTime.toISOString(),
      format,
      opponentLevel: opponentLevel ?? undefined,
    });

    setGround('');
    setCity('');
    setDateTime(new Date());
    setOpponentLevel(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Host Match Request 🏏</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.modalInputLabel}>Ground / Venue Name</Text>
          <TextInput
            style={styles.modalInput}
            placeholder="e.g. Model Town Ground"
            placeholderTextColor={colors.textMuted}
            value={ground}
            onChangeText={setGround}
          />

          <Text style={styles.modalInputLabel}>City</Text>
          <TextInput
            style={styles.modalInput}
            placeholder="e.g. Lahore"
            placeholderTextColor={colors.textMuted}
            value={city}
            onChangeText={setCity}
          />

          <Text style={styles.modalInputLabel}>Match Date & Time</Text>
          <TouchableOpacity
            style={styles.modalInput}
            onPress={() => {
              if (Platform.OS === 'android') {
                DateTimePickerAndroid.open({
                  value: dateTime,
                  mode: 'date',
                  onChange: (event, selectedDate) => {
                    if (event.type === 'set' && selectedDate) {
                      const newDate = selectedDate;
                      DateTimePickerAndroid.open({
                        value: newDate,
                        mode: 'time',
                        onChange: (timeEvent, selectedTime) => {
                          if (timeEvent.type === 'set' && selectedTime) {
                            newDate.setHours(selectedTime.getHours());
                            newDate.setMinutes(selectedTime.getMinutes());
                            setDateTime(new Date(newDate));
                          }
                        },
                      });
                    }
                  },
                });
              } else {
                setShowPicker(true);
              }
            }}
          >
            <Text style={{ color: colors.textDark, paddingVertical: 12 }}>
              {dateTime.toLocaleString()}
            </Text>
          </TouchableOpacity>
          {Platform.OS === 'ios' && showPicker && (
            <DateTimePicker
              value={dateTime}
              mode="datetime"
              display="spinner"
              onChange={(event, selectedDate) => {
                setShowPicker(false);
                if (selectedDate) setDateTime(selectedDate);
              }}
            />
          )}

          <Text style={styles.modalInputLabel}>Cricket Format</Text>
          <View style={styles.modalFormatRow}>
            {PREFERRED_FORMATS.map((fmt) => (
              <TouchableOpacity
                key={fmt}
                style={[styles.modalFormatBtn, format === fmt && styles.modalFormatBtnActive]}
                onPress={() => setFormat(fmt)}
              >
                <Text
                  style={[
                    styles.modalFormatBtnText,
                    format === fmt && styles.modalFormatBtnTextActive,
                  ]}
                >
                  {fmt === 'TAPE_BALL' ? 'Tape Ball' : fmt}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.modalInputLabel}>Looking For (Opponent Level)</Text>
          <View style={[styles.modalFormatRow, styles.wrapRow]}>
            {[null, ...SKILL_LEVELS].map((level) => {
              const active = opponentLevel === level;
              return (
                <TouchableOpacity
                  key={level ?? 'ANY'}
                  style={[styles.modalFormatBtn, styles.levelBtn, active && styles.modalFormatBtnActive]}
                  onPress={() => setOpponentLevel(level)}
                >
                  <Text style={[styles.modalFormatBtnText, active && styles.modalFormatBtnTextActive]}>
                    {level ? skillLabels[level] : 'Any'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleSubmit} activeOpacity={0.85}>
            <Text style={styles.modalSubmitBtnText}>Publish Match Request 🚀</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: colors.textDark },
  modalClose: { fontSize: 20, color: colors.textMuted, padding: 4 },
  modalInputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textDark,
    marginBottom: 4,
    marginTop: spacing.xs,
  },
  modalInput: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default - 4,
    paddingHorizontal: spacing.sm,
    fontSize: 14,
    backgroundColor: colors.inputBg,
    color: colors.textDark,
    justifyContent: 'center',
  },
  modalFormatRow: { flexDirection: 'row', gap: spacing.xs, marginVertical: spacing.xs + 2 },
  modalFormatBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  wrapRow: { flexWrap: 'wrap' },
  levelBtn: { flex: 0, flexGrow: 1, flexBasis: '30%' },
  modalFormatBtnActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  modalFormatBtnText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  modalFormatBtnTextActive: { color: colors.primaryDark, fontWeight: '800' },
  modalSubmitBtn: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: radius.default - 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  modalSubmitBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});