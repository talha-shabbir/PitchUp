import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius } from '../../theme';
import { AppText } from './AppText';

interface Props<K extends string> {
  options: { key: K; label: string; /** a small number next to the label; 0 hides it */ count?: number }[];
  value: K;
  onChange: (key: K) => void;
}

/** One switch with two or three sides, for the main choice on a screen. */
export function Segmented<K extends string>({ options, value, onChange }: Props<K>) {
  return (
    <View style={styles.track}>
      {options.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => !selected && onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={o.count ? `${o.label}, ${o.count}` : o.label}
            style={[styles.item, selected && styles.selected]}
          >
            <AppText variant="label" color={selected ? colors.textDark : colors.textMuted}>
              {o.label}
            </AppText>
            {o.count ? (
              <View style={styles.count}>
                <AppText variant="overline" color="#FFFFFF" style={styles.countText}>
                  {o.count > 9 ? '9+' : o.count}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.tabTrackBg, borderRadius: radius.md, padding: 4 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: radius.sm },
  selected: { backgroundColor: colors.background },
  count: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 10, lineHeight: 12, letterSpacing: 0 },
});
