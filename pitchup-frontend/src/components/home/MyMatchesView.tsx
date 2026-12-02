import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../theme';
import type { MatchStatus } from '../../api/match';
import { STATUS_BADGE, STATUS_LABEL, getStatusActions } from '../../constants/matchStatus';

export interface MyMatchItem {
  id: string;
  homeTeamId: string;
  homeTeamName: string;
  homeCaptainName: string;
  homeCaptainEmail: string;
  homeCaptainPhone: string | null;
  challengingTeamId: string;
  challengingTeamName: string;
  challengingCaptainName: string;
  challengingCaptainEmail: string;
  challengingCaptainPhone: string | null;
  ground: string;
  dateTime: string;
  format: string;
  status: MatchStatus;
}

interface MyMatchesViewProps {
  matches: MyMatchItem[];
  loading: boolean;
  error: string | null;
  myTeamId?: string;
  onStatusUpdate: (id: string, status: MatchStatus) => void;
}

export const MyMatchesView: React.FC<MyMatchesViewProps> = ({
  matches,
  loading,
  error,
  myTeamId,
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
        <Text style={styles.emptyTitle}>No Matches Yet</Text>
        <Text style={styles.emptyText}>
          Accepted challenges will appear here.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Your Matches</Text>
      {matches.map((match) => {
        const isChallenger = match.challengingTeamId === myTeamId;
        const opponent = isChallenger
          ? { team: match.homeTeamName, captain: match.homeCaptainName, email: match.homeCaptainEmail, phone: match.homeCaptainPhone }
          : { team: match.challengingTeamName, captain: match.challengingCaptainName, email: match.challengingCaptainEmail, phone: match.challengingCaptainPhone };
        return (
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

          <View style={styles.contact}>
            <Text style={styles.contactTitle}>Opponent captain · {opponent.captain}</Text>
            <View style={styles.contactRow}>
              {opponent.phone ? (
                <TouchableOpacity style={styles.contactBtn} onPress={() => Linking.openURL(`tel:${opponent.phone}`)}>
                  <Text style={styles.contactBtnText}>📞 {opponent.phone}</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={styles.contactBtn} onPress={() => Linking.openURL(`mailto:${opponent.email}`)}>
                <Text style={styles.contactBtnText} numberOfLines={1}>✉️ {opponent.email}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {match.status === 'PENDING' && (
            <Text style={styles.pendingNote}>
              {isChallenger
                ? `${match.homeTeamName} accepted your challenge. Confirm to lock in the match.`
                : `Waiting for ${match.challengingTeamName} to confirm.`}
            </Text>
          )}
          {getStatusActions(match.status, isChallenger).map((action) => (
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
        );
      })}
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
  contact: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  contactTitle: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 6,
  },
  contactBtn: {
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  contactBtnText: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  pendingNote: {
    backgroundColor: colors.warningBg,
    borderRadius: 8,
    color: colors.warningText,
    fontSize: 12,
    fontWeight: '600',
    marginTop: spacing.sm,
    padding: spacing.xs,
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
