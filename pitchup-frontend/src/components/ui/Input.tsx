import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { colors, fonts, radius, spacing } from '../../theme';
import { AppText } from './AppText';

interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  icon?: LucideIcon;
  password?: boolean;
  required?: boolean;
  right?: React.ReactNode;
  // Lets a screen focus this field, e.g. jump to it from another input.
  ref?: React.Ref<TextInput>;
}

export function Input({ label, hint, error, icon: Icon, password = false, required, right, style, ref, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(password);

  return (
    <View style={styles.wrapper}>
      {label ? (
        <AppText variant="label" color={colors.text} style={styles.label}>
          {label}
          {required ? <AppText variant="label" color={colors.error}> *</AppText> : null}
        </AppText>
      ) : null}
      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}
      >
        {Icon ? <Icon size={18} color={focused ? colors.primary : colors.textSubtle} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textSubtle}
          secureTextEntry={hidden}
          // passwords: no auto-capital first letter, no autocorrect or suggestions
          // (screens can still override these by passing their own props)
          {...(password && { autoCapitalize: 'none', autoCorrect: false, spellCheck: false })}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          // Android draws the hidden-password dots with our custom font (Inter),
          // which makes them jump and lag while typing; use the system font for
          // the dots only (the placeholder keeps Inter because the field is empty)
          style={[styles.input, hidden && !!rest.value && styles.secureText, style]}
        />
        {right}
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            {hidden ? <Eye size={18} color={colors.textMuted} /> : <EyeOff size={18} color={colors.textMuted} />}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.error} style={styles.below}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.below}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.sm },
  label: { marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
  },
  fieldFocused: { borderColor: colors.primary, borderWidth: 1.5 },
  fieldError: { borderColor: colors.error },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.textDark,
    paddingVertical: 12,
  },
  secureText: { fontFamily: undefined, letterSpacing: 2 },
  below: { marginTop: 6 },
});
