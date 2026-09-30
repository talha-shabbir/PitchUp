import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { colors, spacing, radius, shadow } from '../../theme';

export interface ChallengeItem {
  id: string;
  challengingTeamName: string;
  matchGround: string;
  matchFormat: string;
}

interface ChallengeCardProps {
  item: ChallengeItem;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}

const ChallengeCard: React.FC<ChallengeCardProps> = ({ item, onAccept, onDecline }) => {
  return (
    <View style={styles.incomingChallengeCard}>
      <View style={styles.incomingHeader}>
        <Text style={styles.incomingTeamName}>{item.challengingTeamName}</Text>
        <View style={styles.pendingBadge}>
          <Text style={styles.pendingBadgeText}>PENDING</Text>
        </View>
      </View>
      <Text style={styles.incomingDetail}>
        Challenged your match request at {item.matchGround} ({item.matchFormat}).
      </Text>
      <View style={styles.actionBtnRow}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.acceptBtn]}
          onPress={() => onAccept(item.id)}
          activeOpacity={0.8}
        >
          <Text style={styles.acceptBtnText}>Accept Match ✓</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.declineBtn]}
          onPress={() => onDecline(item.id)}
          activeOpacity={0.8}
        >
          <Text style={styles.declineBtnText}>Decline ✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

interface ChallengesViewProps {
  challenges: ChallengeItem[];
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  challenges,
  onAccept,
  onDecline,
}) => {
  if (challenges.length === 0) {
    return (
      <View style={styles.challengesContainer}>
        <Text style={styles.challengeSectionTitle}>Pending Incoming Challenges</Text>
        <Text style={styles.emptyText}>No pending challenges right now.</Text>
      </View>
    );
  }

  return (
    <View style={styles.challengesContainer}>
      <Text style={styles.challengeSectionTitle}>Pending Incoming Challenges</Text>
      {challenges.map((item) => (
        <ChallengeCard key={item.id} item={item} onAccept={onAccept} onDecline={onDecline} />
      ))}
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
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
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
    backgroundColor: colors.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingBadgeText: {
    color: colors.warningText,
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
    backgroundColor: colors.dangerBg,
  },
  declineBtnText: {
    color: colors.error,
    fontWeight: '700',
    fontSize: 13,
  },
});