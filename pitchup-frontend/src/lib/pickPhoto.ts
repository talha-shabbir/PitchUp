import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const PHOTO_SIZE = 512; // pixels; plenty for the biggest avatar we show

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true, // shows the crop step
  aspect: [1, 1],
  quality: 1, // compressed once, below
};

/**
 * Opens the camera or gallery and returns a small square JPEG ready to upload.
 * Returns null if the user backs out.
 */
export async function pickPhoto(from: 'camera' | 'gallery'): Promise<string | null> {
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

  // Phone photos are several MB. Shrinking them makes uploads quick, and saving
  // as a new JPEG also turns iPhone HEIC photos into a format we accept.
  const image = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: PHOTO_SIZE }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return saved.uri;
}
