import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import {
  Ban,
  BellOff,
  CalendarCheck,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Radio,
  Swords,
  Trophy,
  type LucideIcon,
} from 'lucide-react-native';
import { AppText, EmptyState, Screen, ScreenHeader, useToast } from '../components/ui';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationType,
} from '../api/notification';
import { timeAgo } from '../lib/format';
import { colors, radius, spacing } from '../theme';

const ICONS: Record<NotificationType, LucideIcon> = {
  CHALLENGE_RECEIVED: Swords,
  CHALLENGE_ACCEPTED: CircleCheck,
  CHALLENGE_REJECTED: CircleX,
  MATCH_CONFIRMED: CalendarCheck,
  MATCH_CANCELLED: Ban,
  MATCH_STARTED: Radio,
  MATCH_COMPLETED: Trophy,
  RESULT_ENTERED: ClipboardCheck,
  RESULT_REJECTED: CircleX,
};

// where tapping a notification takes you
function open(n: AppNotification) {
  if (n.type === 'CHALLENGE_RECEIVED') return router.push('/matches?filter=challenges');
  // the Confirm button for a pending match lives on its card in the Matches tab,
  // and a cancelled match has nothing to open, so both go to that list
  if (n.type === 'CHALLENGE_ACCEPTED' || n.type === 'MATCH_CANCELLED') return router.push('/matches');
  if (!n.matchId) return;
  if (n.type === 'MATCH_COMPLETED') {
    return router.push({ pathname: '/match/[id]/scorecard', params: { id: n.matchId } });
  }
  router.push({ pathname: '/match/[id]', params: { id: n.matchId } });
}

export default function NotificationsScreen() {
  const toast = useToast();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await getNotifications());
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Could not load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unread = items.filter((n) => !n.readAt).length;

  const handlePress = (n: AppNotification) => {
    if (!n.readAt) {
      // update the screen straight away; the server call happens in the background
      const now = new Date().toISOString();
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: now } : x)));
      markNotificationRead(n.id).catch(() => void load());
    }
    open(n);
  };

  const handleReadAll = async () => {
    try {
      await markAllNotificationsRead();
      const now = new Date().toISOString();
      setItems((prev) => prev.map((x) => (x.readAt ? x : { ...x, readAt: now })));
    } catch (err: any) {
      toast.error('Could not update', err.message);
    }
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <ScreenHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : undefined}
        back
        right={
          unread > 0 ? (
            <Pressable onPress={handleReadAll} hitSlop={10} accessibilityRole="button" style={styles.readAll}>
              <AppText variant="captionMedium" color={colors.primary}>
                Mark all as read
              </AppText>
            </Pressable>
          ) : null
        }
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : error ? (
        <EmptyState icon={CircleX} title="Couldn't load notifications" message={error} actionLabel="Try again" onAction={load} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="You're all caught up"
          message="Challenges and match updates will show up here."
        />
      ) : (
        items.map((n) => <Row key={n.id} item={n} onPress={() => handlePress(n)} />)
      )}
    </Screen>
  );
}

function Row({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const Icon = ICONS[item.type];
  const unread = !item.readAt;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, unread && styles.rowUnread, pressed && styles.pressed]}
    >
      <View style={[styles.icon, unread && styles.iconUnread]}>
        <Icon size={18} color={unread ? colors.primary : colors.textMuted} />
      </View>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText variant="subheading" numberOfLines={1} style={styles.title}>
            {item.title}
          </AppText>
          <AppText variant="caption" color={colors.textSubtle}>
            {timeAgo(item.createdAt)}
          </AppText>
        </View>
        <AppText variant="caption" color={colors.text}>
          {item.body}
        </AppText>
      </View>
      {unread ? <View style={styles.dot} accessibilityLabel="Unread" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.lg },
  readAll: { paddingTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
    borderRadius: radius.default,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowUnread: { backgroundColor: colors.primaryLight, borderColor: colors.primaryLight },
  pressed: { opacity: 0.85 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUnread: { backgroundColor: colors.background },
  text: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6 },
});
