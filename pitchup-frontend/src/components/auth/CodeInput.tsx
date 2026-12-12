import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '../ui';
import { colors, fonts, radius, spacing } from '../../theme';

export const CODE_LENGTH = 6;

interface Props {
  value: string;
  onChange: (digits: string) => void;
  /** Called once all 6 digits are typed or pasted. */
  onComplete?: (digits: string) => void;
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Lets the screen focus the input again, e.g. after a wrong code. */
  inputRef?: React.RefObject<TextInput | null>;
}

/**
 * Six boxes for an emailed 6-digit code.
 * One invisible TextInput does the typing and the boxes only display it,
 * so paste and the keyboard's "code from email" suggestion keep working.
 */
export function CodeInput({ value, onChange, onComplete, error, disabled, autoFocus, inputRef }: Props) {
  const handleChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    onChange(digits);
    if (digits.length === CODE_LENGTH) onComplete?.(digits);
  };

  return (
    <>
      <Pressable onPress={() => inputRef?.current?.focus()} style={styles.boxes}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const active = i === value.length && !disabled;
          return (
            <View key={i} style={[styles.box, active && styles.boxActive, !!error && styles.boxError]}>
              <AppText style={styles.digit}>{value[i] ?? ''}</AppText>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus={autoFocus}
        editable={!disabled}
        style={styles.hiddenInput}
      />
    </>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: spacing.sm },
  box: {
    flex: 1,
    aspectRatio: 0.85,
    maxWidth: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxActive: { borderColor: colors.primary, borderWidth: 1.5 },
  boxError: { borderColor: colors.error },
  digit: { fontFamily: fonts.bold, fontSize: 24, color: colors.textDark },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
