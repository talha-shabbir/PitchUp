import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, radius } from '../../theme';

interface SquadMember {
  name: string;
  role: string;
  number: string;
}

const DEFAULT_SQUAD: SquadMember[] = [
  { name: 'You (Captain)', role: 'All-Rounder', number: '#7' },
  { name: 'Ahmed Raza', role: 'Fast Bowler', number: '#10' },
  { name: 'Hamza Tariq', role: 'Opening Batsman', number: '#18' },
  { name: 'Usman Ali', role: 'Wicket Keeper', number: '#99' },
  { name: 'Bilal Khan', role: 'Spin Bowler', number: '#23' },
];

interface SquadViewProps {
  teamName?: string;
  division?: string;
  members?: SquadMember[];
}

export const SquadView: React.FC<SquadViewProps> = ({
  teamName = 'PitchUp Warriors CC',
  division = 'Division 1 • Lahore City',
  members = DEFAULT_SQUAD,
}) => {
  return (
    <View style={styles.squadContainer}>
      <View style={styles.squadHeader}>
        <View style={styles.squadEmblem}>
          <Text style={styles.squadEmblemText}>⚡</Text>
        </View>
        <Text style={styles.squadTitle}>{teamName}</Text>
        <Text style={styles.squadSubtitle}>{division}</Text>
      </View>

      <View style={styles.squadList}>
        {members.map((member, i) => (
          <View key={i} style={styles.memberCard}>
            <View style={styles.memberAvatar}>
              <Text style={styles.memberAvatarText}>{member.name.charAt(0)}</Text>
            </View>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{member.name}</Text>
              <Text style={styles.memberRole}>{member.role}</Text>
            </View>
            <Text style={styles.memberNumber}>{member.number}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  squadContainer: {
    backgroundColor: colors.background,
    borderRadius: radius.default,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  squadHeader: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  squadEmblem: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  squadEmblemText: {
    fontSize: 28,
  },
  squadTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textDark,
  },
  squadSubtitle: {
    fontSize: 13,
    color: colors.textMuted,
  },
  squadList: {
    gap: spacing.xs + 2,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.xs + 4,
    backgroundColor: '#F8FAF8',
    borderRadius: radius.default - 4,
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs + 2,
  },
  memberAvatarText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 15,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textDark,
  },
  memberRole: {
    fontSize: 12,
    color: colors.textMuted,
  },
  memberNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
});
