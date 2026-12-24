import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../ui';
import { photoUrl } from '../../config';
import type { Size } from '../../lib/cropMath';
import { spacing } from '../../theme';
import { usePanZoom } from './usePanZoom';

const SQUARE: Size = { width: 1, height: 1 }; // profile photos are always square

interface Props {
  name: string;
  photo: string;
  onClose: () => void;
}

/** A player's photo on the full screen; pinch to zoom. */
export function PhotoViewer({ name, photo, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<Size>({ width: 0, height: 0 });
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  const side = Math.min(stage.width, stage.height);
  const centreX = stage.width / 2;
  const centreY = stage.height / 2;
  const { gesture, style } = usePanZoom({ photo: SQUARE, frame: side, centreX, centreY, enabled: state === 'ready' });

  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <StatusBar style="light" />
      {/* a modal is a separate window, so gestures need their own root here */}
      <GestureHandlerRootView style={styles.screen}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.xs }]}>
          <Pressable
            onPress={onClose}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>
          <AppText variant="heading" color="#FFFFFF" numberOfLines={1} style={styles.name}>
            {name}
          </AppText>
        </View>

        <GestureDetector gesture={gesture}>
          <View style={[styles.stage, { marginBottom: insets.bottom }]} onLayout={(e) => setStage(e.nativeEvent.layout)}>
            {side > 0 ? (
              <Animated.View
                style={[styles.photo, { width: side, height: side, left: centreX - side / 2, top: centreY - side / 2 }, style]}
              >
                <Image
                  source={{ uri: photoUrl(photo) }}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                  accessibilityLabel={`Photo of ${name}`}
                  onLoad={() => setState('ready')}
                  onError={() => setState('failed')}
                />
              </Animated.View>
            ) : null}
            {state !== 'ready' ? (
              <View pointerEvents="none" style={styles.message}>
                {state === 'loading' ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <AppText color="#FFFFFF">This photo could not be loaded.</AppText>
                )}
              </View>
            ) : null}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, paddingBottom: spacing.xs },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  name: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden' },
  photo: { position: 'absolute' },
  message: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
