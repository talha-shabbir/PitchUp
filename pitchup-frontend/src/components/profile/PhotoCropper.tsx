import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Check, RotateCw, X } from 'lucide-react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../ui';
import { baseScale, cropRect, type Size } from '../../lib/cropMath';
import { cropPhoto, rotatePhoto, type PickedPhoto } from '../../lib/pickPhoto';
import { colors, spacing } from '../../theme';
import { usePanZoom } from './usePanZoom';

const FRAME_MARGIN = 16;
const DIM = 2000; // thick enough to darken everything around the frame

interface Props {
  photo: PickedPhoto;
  onCancel: () => void;
  /** Uploads the cropped photo. If it throws, the screen stays open and shows why. */
  onSave: (uri: string) => Promise<void>;
}

/** Full-screen square crop: drag to move, pinch to zoom, tick to save. */
export function PhotoCropper({ photo: picked, onCancel, onSave }: Props) {
  const insets = useSafeAreaInsets();
  const [photo, setPhoto] = useState(picked);
  const [stage, setStage] = useState<Size | null>(null);
  const [busy, setBusy] = useState<'saving' | 'rotating' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const frame = stage ? Math.min(stage.width, stage.height) - FRAME_MARGIN * 2 : 0;
  const fit = frame > 0 ? baseScale(photo, frame) : 0;
  const shown = { width: photo.width * fit, height: photo.height * fit };
  const centreX = (stage?.width ?? 0) / 2;
  const centreY = (stage?.height ?? 0) / 2;

  const { gesture, style, current, reset } = usePanZoom({ photo, frame, centreX, centreY, enabled: !busy });

  const rotate = async () => {
    setBusy('rotating');
    setError(null);
    try {
      const turned = await rotatePhoto(photo);
      reset();
      setPhoto(turned);
    } catch {
      setError('Could not rotate the photo. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('saving');
    setError(null);
    try {
      await onSave(await cropPhoto(photo, cropRect(current(), photo, frame)));
    } catch (err: any) {
      // a toast would be hidden behind this screen
      setError(err.message || 'Could not save the photo. Please try again.');
      setBusy(null);
    }
  };

  const cancel = () => {
    if (busy !== 'saving') onCancel();
  };

  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <StatusBar style="light" />
      {/* a modal is a separate window, so gestures need their own root here */}
      <GestureHandlerRootView style={styles.screen}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.xs }]}>
          <BarButton label="Cancel" onPress={cancel} disabled={busy === 'saving'}>
            <X size={24} color="#FFFFFF" />
          </BarButton>
          <AppText variant="heading" color="#FFFFFF">
            Move and zoom
          </AppText>
          <BarButton label="Save photo" onPress={() => void save()} disabled={!!busy || !frame} primary>
            {busy === 'saving' ? <ActivityIndicator color="#FFFFFF" /> : <Check size={24} color="#FFFFFF" strokeWidth={2.6} />}
          </BarButton>
        </View>

        <GestureDetector gesture={gesture}>
          <View style={styles.stage} onLayout={(e) => setStage(e.nativeEvent.layout)}>
            {frame > 0 ? (
              <>
                <Animated.View
                  style={[
                    styles.photo,
                    shown,
                    { left: centreX - shown.width / 2, top: centreY - shown.height / 2 },
                    style,
                  ]}
                >
                  <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
                </Animated.View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.dim,
                    {
                      width: frame + DIM * 2,
                      height: frame + DIM * 2,
                      left: centreX - frame / 2 - DIM,
                      top: centreY - frame / 2 - DIM,
                    },
                  ]}
                />
                <View
                  pointerEvents="none"
                  style={[styles.frame, { width: frame, height: frame, left: centreX - frame / 2, top: centreY - frame / 2 }]}
                >
                  <View style={[styles.vertical, { left: '33.33%' }]} />
                  <View style={[styles.vertical, { left: '66.66%' }]} />
                  <View style={[styles.horizontal, { top: '33.33%' }]} />
                  <View style={[styles.horizontal, { top: '66.66%' }]} />
                </View>
              </>
            ) : null}
          </View>
        </GestureDetector>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
          <AppText variant="caption" align="center" color={error ? '#FFB4AB' : 'rgba(255,255,255,0.7)'}>
            {error ?? 'Drag to move, pinch to zoom'}
          </AppText>
          <BarButton label="Rotate photo" onPress={() => void rotate()} disabled={!!busy}>
            {busy === 'rotating' ? <ActivityIndicator color="#FFFFFF" /> : <RotateCw size={22} color="#FFFFFF" />}
          </BarButton>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

interface BarButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: ReactNode;
}

function BarButton({ label, onPress, disabled, primary, children }: BarButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, primary && styles.primary, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
  },
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.primary },
  pressed: { opacity: 0.6 },
  stage: { flex: 1, overflow: 'hidden' },
  photo: { position: 'absolute' },
  dim: { position: 'absolute', borderWidth: DIM, borderColor: 'rgba(0,0,0,0.6)' },
  frame: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF' },
  vertical: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.5)' },
  horizontal: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.5)' },
  footer: { alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
});
