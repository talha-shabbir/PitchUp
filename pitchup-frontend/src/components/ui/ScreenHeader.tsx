import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, back = false, right }: ScreenHeaderProps) {
  return (
    <View style={styles.wrap}>
      {back ? (
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.back} accessibilityLabel="Go back">
          <ChevronLeft size={22} color={colors.textDark} />
        </Pressable>
      ) : null}
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="display">{title}</AppText>
          {subtitle ? (
            <AppText variant="body" color={colors.textMuted} style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  back: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  text: { flex: 1 },
  subtitle: { marginTop: 4 },
});
