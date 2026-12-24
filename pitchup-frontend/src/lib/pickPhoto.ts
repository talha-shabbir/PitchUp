import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { cropRect } from './cropMath';

const PHOTO_SIZE = 1024; // pixels; sharp when the photo is opened full screen
const EDIT_SIZE = 2048; // longest side while cropping: still sharp when zoomed in

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

// no allowsEditing: we crop in our own PhotoCropper
const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

/** Opens the camera or gallery. Returns null if the user backs out. */
export async function pickPhoto(from: 'camera' | 'gallery'): Promise<PickedPhoto | null> {
  if (from === 'camera') {
    // the gallery needs no permission: the phone only shares the chosen photo
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error("Allow camera access for this app in your phone's settings.");
    }
  }

  const result =
    from === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  if (result.canceled) return null;

  // Redrawing the photo first turns it the right way up, so the width and
  // height we crop with are the ones the user sees. It also converts HEIC.
  let image = await ImageManipulator.manipulate(result.assets[0].uri).renderAsync();
  if (Math.max(image.width, image.height) > EDIT_SIZE) {
    const size = image.width > image.height ? { width: EDIT_SIZE } : { height: EDIT_SIZE };
    image = await ImageManipulator.manipulate(image).resize(size).renderAsync();
  }
  return image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
}

/** Turns the photo a quarter turn clockwise. */
export async function rotatePhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  const image = await ImageManipulator.manipulate(photo.uri).rotate(90).renderAsync();
  return image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
}

/** Cuts out the chosen square and returns a small JPEG ready to upload. */
export async function cropPhoto(photo: PickedPhoto, rect: ReturnType<typeof cropRect>): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri).crop(rect);
  if (rect.width > PHOTO_SIZE) context.resize({ width: PHOTO_SIZE });
  const image = await context.renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
}
