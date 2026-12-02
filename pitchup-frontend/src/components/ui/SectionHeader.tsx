import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';

export function SectionHeader({ title, meta, right }: { title: string; meta?: string; right?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <AppText variant="heading">{title}</AppText>
      {right ?? (meta ? <AppText variant="captionMedium" color={colors.textMuted}>{meta}</AppText> : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.sm - 4,
  },
});
