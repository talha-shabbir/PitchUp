import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { colors, radius, shadow, spacing } from '../../theme';
import { AppText } from './AppText';

type ToastTone = 'success' | 'error' | 'info';
interface ToastState {
  id: number;
  title: string;
  message?: string;
  tone: ToastTone;
}

interface ToastApi {
  show: (title: string, options?: { message?: string; tone?: ToastTone }) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE = {
  success: { icon: CircleCheck, color: colors.primary },
  error: { icon: CircleAlert, color: colors.error },
  info: { icon: Info, color: colors.infoText },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = useCallback<ToastApi['show']>((title, options) => {
    counter.current += 1;
    setToast({ id: counter.current, title, message: options?.message, tone: options?.tone ?? 'info' });
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (title, message) => show(title, { message, tone: 'success' }),
      error: (title, message) => show(title, { message, tone: 'error' }),
    }),
    [show],
  );
  const hide = useCallback(() => setToast(null), []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} onDone={hide} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));
  const { icon: Icon, color } = TONE[toast.tone];

  useEffect(() => {
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 8 }),
      Animated.delay(2600),
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(({ finished }) => finished && onDone());
  }, [anim, onDone]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        { top: insets.top + spacing.xs },
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        },
      ]}
    >
      <View style={[styles.toast, { borderLeftColor: color }]}>
        <Icon size={20} color={color} />
        <View style={styles.text}>
          <AppText variant="subheading">{toast.title}</AppText>
          {toast.message ? (
            <AppText variant="caption" color={colors.textMuted}>
              {toast.message}
            </AppText>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.sm, right: spacing.sm, zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    ...shadow.raised,
  },
  text: { flex: 1 },
});
