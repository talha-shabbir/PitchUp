import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, radius, shadow } from '../../theme';

export interface MatchRequestItem {
  id: string;
  teamName: string;
  captainName: string;
  city: string;
  ground: string;
  format: string;
  skillLevel: string;
  dateTime: string;
  overs: number;
  pitchType: string;
  status: string;
}

interface MatchCardProps {
  item: MatchRequestItem;
  onChallenge: (teamName: string) => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({ item, onChallenge }) => {
  return (
    <View style={styles.matchCard}>
      <View style={styles.cardTopRow}>
        <View style={styles.teamAvatar}>
          <Text style={styles.teamAvatarText}>{item.teamName.charAt(0)}</Text>
        </View>
        <View style={styles.teamInfo}>
          <Text style={styles.cardTeamName}>{item.teamName}</Text>
          <Text style={styles.cardCaptain}>Captain: {item.captainName}</Text>
        </View>
        <View
          style={[
            styles.formatTag,
            item.format === 'TAPE_BALL'
              ? styles.formatTagTape
              : styles.formatTagLeather,
          ]}
        >
          <Text
            style={[
              styles.formatTagText,
              item.format === 'TAPE_BALL'
                ? styles.formatTagTapeText
                : styles.formatTagLeatherText,
            ]}
          >
            {item.format === 'TAPE_BALL' ? 'TAPE BALL' : item.format}
          </Text>
        </View>
      </View>

      {/* Match Details */}
      <View style={styles.cardBody}>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>📅</Text>
          <Text style={styles.detailText}>{item.dateTime}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailIcon}>📍</Text>
          <Text style={styles.detailText}>
            {item.ground}, <Text style={styles.boldCity}>{item.city}</Text>
          </Text>
        </View>
        <View style={styles.tagPillsRow}>
          <View style={styles.infoPill}>
            <Text style={styles.infoPillText}>🎯 {item.skillLevel}</Text>
          </View>
          <View style={styles.infoPill}>
            <Text style={styles.infoPillText}>⏱️ {item.overs} Overs</Text>
          </View>
          <View style={styles.infoPill}>
            <Text style={styles.infoPillText}>🌱 {item.pitchType}</Text>
          </View>
        </View>
      </View>

      {/* Action Button */}
      <TouchableOpacity
        style={styles.challengeButton}
        onPress={() => onChallenge(item.teamName)}
        activeOpacity={0.85}
      >
        <Text style={styles.challengeButtonText}>Challenge This Team ⚔️</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  matchCard: {
    backgroundColor: colors.background,
    borderRadius: radius.default,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.default,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs + 4,
  },
  teamAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs + 2,
  },
  teamAvatarText: {
    color: colors.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  teamInfo: {
    flex: 1,
  },
  cardTeamName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textDark,
  },
  cardCaptain: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  formatTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  formatTagTape: {
    backgroundColor: '#FFF3E0',
  },
  formatTagTapeText: {
    color: '#E65100',
    fontSize: 11,
    fontWeight: '800',
  },
  formatTagLeather: {
    backgroundColor: colors.primaryLight,
  },
  formatTagLeatherText: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '800',
  },
  cardBody: {
    gap: 6,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F0',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F0',
    marginBottom: spacing.xs + 4,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailIcon: {
    fontSize: 13,
  },
  detailText: {
    fontSize: 13,
    color: colors.textDark,
  },
  boldCity: {
    fontWeight: '700',
    color: colors.primaryDark,
  },
  tagPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  infoPill: {
    backgroundColor: '#F3F5F4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  infoPillText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  challengeButton: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radius.default - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeButtonText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 14,
  },
});
