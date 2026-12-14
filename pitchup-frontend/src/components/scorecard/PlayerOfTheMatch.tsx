import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Award, ChevronRight } from 'lucide-react-native';
import { AppText, Card } from '../ui';
import type { MatchSummary } from '../../api/scoring';
import { colors } from '../../theme';

type Potm = NonNullable<MatchSummary['playerOfTheMatch']>;

/** Player of the match; registered players open their career stats. */
export function PlayerOfTheMatch({ player }: { player: Potm }) {
  const open = player.userId
    ? () => router.push({ pathname: '/player/[userId]', params: { userId: player.userId! } })
    : undefined;
  return (
    <Card onPress={open}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Award size={22} color={colors.warningText} />
        </View>
        <View style={styles.flex}>
          <AppText variant="overline" color={colors.textMuted}>
            Player of the match
          </AppText>
          <AppText variant="heading" numberOfLines={1}>
            {player.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {player.team} · {player.reason}
          </AppText>
        </View>
        {open ? <ChevronRight size={18} color={colors.textSubtle} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.warningBg, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
