import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { colors, spacing, radius, shadow } from '../../theme';

interface ChallengesViewProps {
  onAccept?: (teamName: string) => void;
  onDecline?: (teamName: string) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  onAccept,
  onDecline,
}) => {
  const handleAccept = (team: string) => {
    if (onAccept) onAccept(team);
    else Alert.alert('Match Accepted! 🏏', `Match locked against ${team}. Ground is booked!`);
  };

  const handleDecline = (team: string) => {
    if (onDecline) onDecline(team);
    else Alert.alert('Challenge Declined', `Declined challenge from ${team}.`);
  };

  return (
    <View style={styles.challengesContainer}>
      <Text style={styles.challengeSectionTitle}>Pending Incoming Challenges</Text>
      
      <View style={styles.incomingChallengeCard}>
        <View style={styles.incomingHeader}>
          <Text style={styles.incomingTeamName}>Faisalabad Fighters</Text>
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingBadgeText}>PENDING</Text>
          </View>
        </View>
        <Text style={styles.incomingDetail}>
          Challenged your match request at Model Town Ground (T20).
        </Text>
        <View style={styles.actionBtnRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.acceptBtn]}
            onPress={() => handleAccept('Faisalabad Fighters')}
            activeOpacity={0.8}
          >
            <Text style={styles.acceptBtnText}>Accept Match ✓</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.declineBtn]}
            onPress={() => handleDecline('Faisalabad Fighters')}
            activeOpacity={0.8}
          >
            <Text style={styles.declineBtnText}>Decline ✕</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  challengesContainer: {
    gap: spacing.sm,
  },
  challengeSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textDark,
  },
  incomingChallengeCard: {
    backgroundColor: colors.background,
    borderRadius: radius.default,
    padding: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.default,
  },
  incomingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  incomingTeamName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textDark,
  },
  pendingBadge: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingBadgeText: {
    color: '#F57F17',
    fontSize: 10,
    fontWeight: '800',
  },
  incomingDetail: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.default - 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtn: {
    backgroundColor: colors.primary,
  },
  acceptBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
  },
  declineBtn: {
    backgroundColor: '#FFEBEE',
  },
  declineBtnText: {
    color: colors.error,
    fontWeight: '700',
    fontSize: 13,
  },
});
