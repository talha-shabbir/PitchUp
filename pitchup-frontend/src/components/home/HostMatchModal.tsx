import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { colors, spacing, radius } from '../../theme';
import { PREFERRED_FORMATS } from '../../constants/formats';

interface HostMatchModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (matchData: {
    ground: string;
    city: string;
    dateTime: string;
    format: string;
  }) => void;
}

export const HostMatchModal: React.FC<HostMatchModalProps> = ({
  visible,
  onClose,
  onSubmit,
}) => {
  const [ground, setGround] = useState('');
  const [city, setCity] = useState('Lahore');
  const [dateTime, setDateTime] = useState('');
  const [format, setFormat] = useState('T20');

  const handleSubmit = () => {
    if (!ground.trim() || !dateTime.trim()) {
      Alert.alert('Missing Details', 'Please fill in ground name and match date/time.');
      return;
    }

    onSubmit({
      ground: ground.trim(),
      city: city.trim(),
      dateTime: dateTime.trim(),
      format,
    });

    setGround('');
    setDateTime('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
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
            placeholder="e.g. Model Town Ground, Lahore"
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
          <TextInput
            style={styles.modalInput}
            placeholder="e.g. Sat, Oct 10 • 4:00 PM"
            placeholderTextColor={colors.textMuted}
            value={dateTime}
            onChangeText={setDateTime}
          />

          <Text style={styles.modalInputLabel}>Cricket Format</Text>
          <View style={styles.modalFormatRow}>
            {PREFERRED_FORMATS.map((fmt) => (
              <TouchableOpacity
                key={fmt}
                style={[
                  styles.modalFormatBtn,
                  format === fmt && styles.modalFormatBtnActive,
                ]}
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

          <TouchableOpacity
            style={styles.modalSubmitBtn}
            onPress={handleSubmit}
            activeOpacity={0.85}
          >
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
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textDark,
  },
  modalClose: {
    fontSize: 20,
    color: colors.textMuted,
    padding: 4,
  },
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
  },
  modalFormatRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginVertical: spacing.xs + 2,
  },
  modalFormatBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  modalFormatBtnActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  modalFormatBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  modalFormatBtnTextActive: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  modalSubmitBtn: {
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: radius.default - 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  modalSubmitBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
