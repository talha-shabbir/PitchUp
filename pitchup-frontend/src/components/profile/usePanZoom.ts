import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { keepInside, zoomAround, type Size, type View as PhotoView } from '../../lib/cropMath';

const START: PhotoView = { x: 0, y: 0, zoom: 1 };

interface Options {
  photo: Size;
  /** side of the square the photo has to keep covered */
  frame: number;
  /** middle of the touch area, where the photo starts */
  centreX: number;
  centreY: number;
  enabled?: boolean;
}

/** Drag to move and pinch to zoom; shared by the crop screen and the photo viewer. */
export function usePanZoom({ photo, frame, centreX, centreY, enabled = true }: Options) {
  // shared values live on the UI thread, so moving the photo never re-renders React
  const view = useSharedValue<PhotoView>(START);
  const zoomAtStart = useSharedValue(1);

  const pan = Gesture.Pan()
    .enabled(enabled)
    .onChange((e) => {
      const v = view.get();
      view.set(keepInside({ ...v, x: v.x + e.changeX, y: v.y + e.changeY }, photo, frame));
    });
  const pinch = Gesture.Pinch()
    .enabled(enabled)
    .onStart(() => {
      zoomAtStart.set(view.get().zoom);
    })
    .onUpdate((e) => {
      const next = zoomAround(view.get(), zoomAtStart.get() * e.scale, e.focalX - centreX, e.focalY - centreY);
      view.set(keepInside(next, photo, frame));
    });

  const style = useAnimatedStyle(() => {
    const v = view.get();
    return { transform: [{ translateX: v.x }, { translateY: v.y }, { scale: v.zoom }] };
  });

  return {
    gesture: Gesture.Simultaneous(pan, pinch),
    style,
    current: () => view.get(),
    reset: () => view.set(START),
  };
}
