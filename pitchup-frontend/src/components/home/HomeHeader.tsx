import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { router } from 'expo-router';
import { clearToken } from '../../storage/token';
import { colors, spacing, radius } from '../../theme';

interface HomeHeaderProps {
  onLogout?: () => void;
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({ onLogout }) => {
  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of PitchUp?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await clearToken();
          if (onLogout) onLogout();
          router.replace('/login');
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoBadge}>
          <Text style={styles.logoLetter}>P</Text>
        </View>
        <View>
          <Text style={styles.headerTitle}>PitchUp</Text>
          <Text style={styles.headerSubtitle}>🏏 Find Opponents • Book Pitches</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.profileButton}
        onPress={() => router.push('/profile')}
        activeOpacity={0.7}
      >
        <Text style={styles.profileText}>Profile</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={handleLogout}
        activeOpacity={0.7}
      >
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 4,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: radius.default - 4,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLetter: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '800',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.dangerBg,
  },
  profileButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    marginLeft: 'auto',
    marginRight: spacing.xs,
  },
  profileText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '700',
  },
  logoutText: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '700',
  },
});
