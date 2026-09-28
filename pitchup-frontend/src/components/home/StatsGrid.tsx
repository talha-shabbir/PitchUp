import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../../theme';

interface StatsGridProps {
  matchesCount?: number;
  wonCount?: number;
  winRate?: string;
  squadCount?: number;
}

export const StatsGrid: React.FC<StatsGridProps> = ({
  matchesCount = 14,
  wonCount = 10,
  winRate = '71%',
  squadCount = 11,
}) => {
  return (
    <View style={styles.statsRow}>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{matchesCount}</Text>
        <Text style={styles.statLabel}>Matches</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={[styles.statValue, { color: colors.primary }]}>{wonCount}</Text>
        <Text style={styles.statLabel}>Won</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{winRate}</Text>
        <Text style={styles.statLabel}>Win Rate</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{squadCount}</Text>
        <Text style={styles.statLabel}>Squad</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: radius.default,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textDark,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
  },
});
