import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../../theme';

interface StatsGridProps {
  playedCount: number;
  upcomingCount: number;
  challengesCount: number;
}

export const StatsGrid: React.FC<StatsGridProps> = ({
  playedCount,
  upcomingCount,
  challengesCount,
}) => {
  return (
    <View style={styles.statsRow}>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{playedCount}</Text>
        <Text style={styles.statLabel}>Played</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={[styles.statValue, { color: colors.primary }]}>{upcomingCount}</Text>
        <Text style={styles.statLabel}>Upcoming</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{challengesCount}</Text>
        <Text style={styles.statLabel}>Challenges</Text>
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
