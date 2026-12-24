import { useRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LucideIcon } from 'lucide-react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';
import { Button } from './Button';

export interface SheetAction {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  /** red, for actions that remove something */
  danger?: boolean;
}

interface Props {
  visible: boolean;
  title: string;
  actions: SheetAction[];
  onClose: () => void;
}

/** A menu that slides up from the bottom. Tapping outside or Cancel closes it. */
export function ActionSheet({ visible, title, actions, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const chosen = useRef<(() => void) | null>(null);

  const choose = (action: SheetAction) => {
    onClose();
    // iPhones can't open the camera or another screen until this one has
    // finished closing, so there the action waits for onDismiss
    if (Platform.OS === 'ios') chosen.current = action.onPress;
    else action.onPress();
  };

  const runChosen = () => {
    const action = chosen.current;
    chosen.current = null;
    action?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={runChosen}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.handle} />
          <AppText variant="heading" style={styles.title}>
            {title}
          </AppText>
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Pressable
                key={action.label}
                onPress={() => choose(action)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={[styles.icon, action.danger && styles.dangerIcon]}>
                  <Icon size={20} color={action.danger ? colors.error : colors.primary} />
                </View>
                <AppText variant="bodyMedium" color={action.danger ? colors.error : colors.textDark}>
                  {action.label}
                </AppText>
              </Pressable>
            );
          })}
          <Button title="Cancel" variant="secondary" onPress={onClose} style={styles.cancel} />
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderRadius: radius.md },
  pressed: { backgroundColor: colors.surface },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIcon: { backgroundColor: colors.dangerBg },
  cancel: { marginTop: spacing.sm },
});
