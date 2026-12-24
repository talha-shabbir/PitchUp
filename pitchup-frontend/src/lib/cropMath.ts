// The numbers behind the crop screen: a photo moves and zooms under a fixed
// square frame. x and y say how far the photo's centre is from the frame's.
// "worklet" lets the gestures call these on the UI thread, so dragging is smooth.

export interface Size {
  width: number;
  height: number;
}

export interface View {
  x: number;
  y: number;
  zoom: number;
}

export const MAX_ZOOM = 5;

/** Screen points per photo pixel at zoom 1, where the short side fills the frame. */
export function baseScale(photo: Size, frame: number) {
  'worklet';
  return frame / Math.min(photo.width, photo.height);
}

const clamp = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

/** Keeps the photo covering the whole frame, so a crop never has empty edges. */
export function keepInside(view: View, photo: Size, frame: number): View {
  'worklet';
  const zoom = clamp(view.zoom, 1, MAX_ZOOM);
  const scale = baseScale(photo, frame) * zoom;
  const maxX = Math.max(0, (photo.width * scale - frame) / 2);
  const maxY = Math.max(0, (photo.height * scale - frame) / 2);
  return { zoom, x: clamp(view.x, -maxX, maxX), y: clamp(view.y, -maxY, maxY) };
}

/** Zooms while the point between the two fingers (from the frame's centre) stays put. */
export function zoomAround(view: View, zoom: number, focalX: number, focalY: number): View {
  'worklet';
  const next = clamp(zoom, 1, MAX_ZOOM);
  const ratio = next / view.zoom;
  return { zoom: next, x: focalX - (focalX - view.x) * ratio, y: focalY - (focalY - view.y) * ratio };
}

/** The square of photo pixels that is inside the frame. */
export function cropRect(view: View, photo: Size, frame: number) {
  const { x, y, zoom } = keepInside(view, photo, frame);
  const scale = baseScale(photo, frame) * zoom;
  const side = Math.max(1, Math.min(Math.round(frame / scale), photo.width, photo.height));
  return {
    originX: clamp(Math.round(photo.width / 2 - x / scale - side / 2), 0, photo.width - side),
    originY: clamp(Math.round(photo.height / 2 - y / scale - side / 2), 0, photo.height - side),
    width: side,
    height: side,
  };
}
