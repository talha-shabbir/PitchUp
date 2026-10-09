import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../theme';
import type { MatchStatus } from '../../api/match';
import { STATUS_ACTIONS, STATUS_BADGE, STATUS_LABEL } from '../../constants/matchStatus';

export interface MyMatchItem {
  id: string;
  homeTeamName: string;
  homeCaptainName: string;
  challengingTeamName: string;
  challengingCaptainName: string;
  ground: string;
  dateTime: string;
  format: string;
  status: MatchStatus;
}

interface MyMatchesViewProps {
  matches: MyMatchItem[];
  loading: boolean;
  error: string | null;
  onStatusUpdate: (id: string, status: MatchStatus) => void;
}

export const MyMatchesView: React.FC<MyMatchesViewProps> = ({
  matches,
  loading,
  error,
  onStatusUpdate,
}) => {
  if (loading) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  if (matches.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyIcon}>🏏</Text>
        <Text style={styles.emptyTitle}>No Confirmed Matches</Text>
        <Text style={styles.emptyText}>
          Accepted challenges will appear here.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Confirmed Matches</Text>
      {matches.map((match) => (
        <View key={match.id} style={styles.matchCard}>
          <View style={styles.headerRow}>
            <Text style={styles.dateTime}>{match.dateTime}</Text>
            <Text
              style={[
                styles.status,
                {
                  backgroundColor: STATUS_BADGE[match.status].bg,
                  color: STATUS_BADGE[match.status].text,
                },
              ]}
            >
              {STATUS_LABEL[match.status]}
            </Text>
          </View>

          <View style={styles.teamsRow}>
            <View style={styles.team}>
              <Text style={styles.teamName}>{match.homeTeamName}</Text>
              <Text style={styles.captain}>Captain: {match.homeCaptainName}</Text>
            </View>
            <Text style={styles.vs}>VS</Text>
            <View style={[styles.team, styles.awayTeam]}>
              <Text style={styles.teamName}>{match.challengingTeamName}</Text>
              <Text style={styles.captain}>
                Captain: {match.challengingCaptainName}
              </Text>
            </View>
          </View>

          <View style={styles.details}>
            <Text style={styles.detail}>📍 {match.ground}</Text>
            <Text style={styles.detail}>🏏 {match.format}</Text>
          </View>
          {STATUS_ACTIONS[match.status].map((action) => (
            <TouchableOpacity
              key={action.next}
              style={[
                styles.action,
                action.variant === 'danger' && styles.dangerAction,
              ]}
              onPress={() => onStatusUpdate(match.id, action.next)}
            >
              <Text
                style={[
                  styles.actionText,
                  action.variant === 'danger' && styles.dangerActionText,
                ]}
              >
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textDark,
    fontSize: 16,
    fontWeight: '800',
  },
  matchCard: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: radius.default,
    borderWidth: 1,
    padding: spacing.sm,
    ...shadow.default,
  },
  headerRow: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: spacing.xs,
  },
  dateTime: {
    color: colors.textDark,
    fontSize: 13,
    fontWeight: '700',
  },
  status: {
    borderRadius: 6,
    fontSize: 10,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  action: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.default - 6,
    marginTop: spacing.sm,
    paddingVertical: 10,
  },
  dangerAction: {
    backgroundColor: colors.dangerBg,
  },
  actionText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  dangerActionText: {
    color: colors.error,
  },
  teamsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  team: {
    flex: 1,
  },
  awayTeam: {
    alignItems: 'flex-end',
  },
  teamName: {
    color: colors.textDark,
    fontSize: 15,
    fontWeight: '800',
  },
  captain: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  vs: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  details: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    gap: 5,
    paddingTop: spacing.xs,
  },
  detail: {
    color: colors.textDark,
    fontSize: 13,
  },
  centeredState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: radius.default,
    borderWidth: 1,
    padding: spacing.md,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: colors.textDark,
    fontSize: 18,
    fontWeight: '800',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
});
