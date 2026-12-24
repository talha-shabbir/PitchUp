import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../theme';
import { AppText } from './AppText';
import { Button } from './Button';

interface ConfirmOptions {
  title: string;
  message?: string;
  /** the "yes" button; say what it does, e.g. "Log out" */
  confirmLabel: string;
  cancelLabel?: string;
  /** red "yes" button, for actions that remove or cancel something */
  danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Shows one confirmation box for the whole app; screens open it with useConfirm. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  // the text stays set while the box fades out, so it doesn't go blank
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [visible, setVisible] = useState(false);
  const resolver = useRef<((answer: boolean) => void) | null>(null);

  const answer = useCallback((value: boolean) => {
    const resolve = resolver.current;
    resolver.current = null; // a quick second tap does nothing
    setVisible(false);
    resolve?.(value);
  }, []);

  const confirm = useCallback<Confirm>((next) => {
    resolver.current?.(false); // a new question replaces an unanswered one
    return new Promise((resolve) => {
      resolver.current = resolve;
      setOptions(next);
      setVisible(true);
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => answer(false)}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => answer(false)} accessibilityLabel="Close" />
          {options ? (
            <View style={styles.box} accessibilityViewIsModal>
              <AppText variant="title" align="center" accessibilityRole="header">
                {options.title}
              </AppText>
              {options.message ? (
                <AppText align="center" color={colors.textMuted}>
                  {options.message}
                </AppText>
              ) : null}
              <View style={styles.buttons}>
                <Button
                  title={options.cancelLabel ?? 'Cancel'}
                  variant="outline"
                  onPress={() => answer(false)}
                  style={styles.button}
                />
                <Button
                  title={options.confirmLabel}
                  variant={options.danger ? 'danger' : 'primary'}
                  onPress={() => answer(true)}
                  style={styles.button}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

/** Asks a yes/no question: `if (!(await confirm({ ... }))) return;` */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside ConfirmProvider');
  return confirm;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  box: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadow.raised,
  },
  buttons: { flexDirection: 'row', gap: 12, marginTop: spacing.sm },
  button: { flex: 1, paddingHorizontal: spacing.xs },
});
