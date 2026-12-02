import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../ui';
import { colors, spacing } from '../../theme';

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.md }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={styles.logo}>
            <AppText variant="title" color="#FFFFFF">
              P
            </AppText>
          </View>
          <View>
            <AppText variant="heading">PitchUp</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              Find opponents. Play cricket.
            </AppText>
          </View>
        </View>

        <AppText variant="display" style={styles.title}>
          {title}
        </AppText>
        <AppText variant="body" color={colors.textMuted} style={styles.subtitle}>
          {subtitle}
        </AppText>

        {children}

        <View style={styles.footer}>{footer}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.xl },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginBottom: 6 },
  subtitle: { marginBottom: spacing.md },
  footer: { marginTop: 'auto', paddingTop: spacing.lg, alignItems: 'center' },
});
