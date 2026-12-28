import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, radius, spacing } from '../../theme';

/** Grey shapes where the cards will appear, gently pulsing while they load. */
export function SkeletonCards({ count = 3 }: { count?: number }) {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const step = (toValue: number) => Animated.timing(opacity, { toValue, duration: 700, useNativeDriver: true });
    const pulse = Animated.loop(Animated.sequence([step(0.45), step(1)]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View style={{ opacity }} accessible accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.card}>
          <View style={styles.top}>
            <View style={styles.circle} />
            <View style={styles.lines}>
              <Line width="55%" />
              <Line width="35%" />
            </View>
          </View>
          <Line width="80%" />
          <Line width="65%" />
        </View>
      ))}
    </Animated.View>
  );
}

const Line = ({ width }: { width: DimensionValue }) => <View style={[styles.line, { width }]} />;

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background,
    borderRadius: radius.default,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    marginBottom: spacing.sm - 4,
    gap: 12,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  circle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tabTrackBg },
  lines: { flex: 1, gap: 8 },
  line: { height: 12, borderRadius: 6, backgroundColor: colors.tabTrackBg },
});
