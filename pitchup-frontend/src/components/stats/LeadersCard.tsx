import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { AppText, Avatar, Card } from '../ui';
import { colors, spacing } from '../../theme';

export interface Leader {
  memberId: string;
  name: string;
  userId: string | null;
  photo: string | null;
  /** big number on the right, e.g. "142" runs or "9" wickets */
  value: string;
  /** small line under the name, e.g. "5 innings · SR 131" */
  detail: string;
}

/** Top players in one category; players with an account open their stats page. */
export function LeadersCard({ title, unit, leaders }: { title: string; unit: string; leaders: Leader[] }) {
  return (
    <Card padded={false} style={styles.card}>
      <AppText variant="subheading" style={styles.title}>
        {title}
      </AppText>
      {leaders.map((l) => {
        const row = (
          <>
            <Avatar name={l.name} photo={l.photo} size={34} />
            <View style={styles.flex}>
              <AppText variant="bodyMedium" numberOfLines={1}>
                {l.name}
              </AppText>
              <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
                {l.detail}
              </AppText>
            </View>
            <AppText variant="heading">{l.value}</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {unit}
            </AppText>
            {l.userId ? <ChevronRight size={16} color={colors.textSubtle} /> : <View style={styles.chevronSpace} />}
          </>
        );
        return l.userId ? (
          <Pressable
            key={l.memberId}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: '/player/[userId]', params: { userId: l.userId! } })}
          >
            {row}
          </Pressable>
        ) : (
          <View key={l.memberId} style={styles.row}>
            {row}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4, paddingBottom: 4 },
  title: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.sm, paddingVertical: 10 },
  pressed: { backgroundColor: colors.surface },
  flex: { flex: 1 },
  chevronSpace: { width: 16 },
});
