import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, radius, shadow } from '../../theme';

interface CaptainHeroProps {
  onHostPress: () => void;
}

export const CaptainHero: React.FC<CaptainHeroProps> = ({ onHostPress }) => {
  return (
    <View style={styles.heroCard}>
      <View style={styles.heroGlow} />
      <View style={styles.heroContent}>
        <View style={styles.badgePill}>
          <Text style={styles.badgePillText}>CAPTAIN DASHBOARD</Text>
        </View>
        <Text style={styles.heroHeading}>Ready for the next match?</Text>
        <Text style={styles.heroDescription}>
          Host an open pitch challenge or challenge available teams in your city.
        </Text>

        <View style={styles.heroBtnRow}>
          <TouchableOpacity
            style={styles.primaryHeroBtn}
            onPress={onHostPress}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryHeroBtnText}>+ Host Match Request</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: radius.default,
    padding: spacing.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    position: 'relative',
    ...shadow.default,
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroContent: {
    zIndex: 2,
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: spacing.xs,
  },
  badgePillText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 4,
  },
  heroDescription: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  heroBtnRow: {
    flexDirection: 'row',
  },
  primaryHeroBtn: {
    backgroundColor: '#FFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.default - 4,
  },
  primaryHeroBtnText: {
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 14,
  },
});
