import { StyleSheet, View } from 'react-native';
import { ChevronRight, Sparkles } from 'lucide-react-native';
import { AppText, Card } from '../ui';
import { colors, spacing } from '../../theme';

/** The row that opens an analysis, on the profile and in the team tab. */
export function AnalysisLink({ title, subtitle, onPress }: { title: string; subtitle: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.row}>
      <View style={styles.icon}>
        <Sparkles size={20} color={colors.primary} />
      </View>
      <View style={styles.text}>
        <AppText variant="subheading">{title}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {subtitle}
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  text: { flex: 1 },
});
