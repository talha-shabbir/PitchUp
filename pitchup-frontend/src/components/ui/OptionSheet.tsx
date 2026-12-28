import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';

interface Props<V> {
  visible: boolean;
  title: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
  onClose: () => void;
}

/** Pick one of a few options from the bottom of the screen, e.g. a filter. */
export function OptionSheet<V extends string | null>({ visible, title, options, value, onChange, onClose }: Props<V>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.handle} />
          <AppText variant="heading" style={styles.title}>
            {title}
          </AppText>
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <Pressable
                key={o.label}
                onPress={() => {
                  onClose();
                  if (!selected) onChange(o.value);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <AppText variant={selected ? 'subheading' : 'body'} color={selected ? colors.primary : colors.textDark} style={styles.flex}>
                  {o.label}
                </AppText>
                {selected ? <Check size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  title: { marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 50, borderTopWidth: 1, borderTopColor: colors.divider },
  pressed: { backgroundColor: colors.surface },
  flex: { flex: 1 },
});
