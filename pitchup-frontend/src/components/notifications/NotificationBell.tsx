import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { AppText } from '../ui';
import { getUnreadCount } from '../../api/notification';
import { colors } from '../../theme';

const POLL_MS = 30_000;

// Unread count that refreshes when the screen gains focus and then every 30s
// while it stays open. Polling stops when you leave the screen (the cleanup
// function below), so a hidden screen never keeps calling the server.
function useUnreadCount() {
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = () =>
        getUnreadCount()
          .then((n) => active && setCount(n))
          .catch(() => {}); // a missed poll is fine; the next one retries
      void refresh();
      const timer = setInterval(refresh, POLL_MS);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, []),
  );

  return count;
}

export function NotificationBell() {
  const count = useUnreadCount();
  const label = count > 0 ? `Notifications, ${count} unread` : 'Notifications';

  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Bell size={20} color={colors.textDark} />
      {count > 0 ? (
        <View style={styles.badge}>
          <AppText variant="overline" color="#FFFFFF" style={styles.badgeText}>
            {count > 9 ? '9+' : count}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.error,
    borderWidth: 2,
    borderColor: colors.screenBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, lineHeight: 12 },
});
