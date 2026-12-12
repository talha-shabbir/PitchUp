import { StyleSheet, View } from 'react-native';
import { AppText } from '../ui';
import { colors } from '../../theme';

export interface StatItem {
  label: string;
  value: string | number;
}

/** A grid of small number + label tiles, 4 per row. */
export function StatGrid({ items }: { items: StatItem[] }) {
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.label} style={styles.tile}>
          <AppText variant="heading" numberOfLines={1}>
            {item.value}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '25%', alignItems: 'center', gap: 2 },
});
