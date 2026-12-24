import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Camera, Image as ImageIcon, Images, Trash2 } from 'lucide-react-native';
import { ActionSheet, Avatar, useToast, type SheetAction } from '../ui';
import { removeMyPhoto, uploadMyPhoto } from '../../api/user';
import { pickPhoto, type PickedPhoto } from '../../lib/pickPhoto';
import { colors } from '../../theme';
import { PhotoCropper } from './PhotoCropper';
import { PhotoViewer } from './PhotoViewer';

interface Props {
  name: string;
  photo: string | null;
  onChange: (photo: string | null) => void;
}

/** My own picture on the Profile tab: tap it to view, add, change or remove the photo. */
export function ProfilePhoto({ name, photo, onChange }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);

  const choose = async (from: 'camera' | 'gallery') => {
    setBusy(true);
    try {
      setPicked(await pickPhoto(from)); // a picked photo opens the crop screen
    } catch (err: any) {
      toast.error('Could not open photo', err.message);
    } finally {
      setBusy(false);
    }
  };

  // if the upload fails, the crop screen catches the error and stays open
  const save = async (uri: string) => {
    onChange((await uploadMyPhoto(uri)).photo);
    setPicked(null);
    toast.success('Photo updated');
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeMyPhoto();
      onChange(null);
      toast.show('Photo removed');
    } catch (err: any) {
      toast.error('Could not remove photo', err.message);
    } finally {
      setBusy(false);
    }
  };

  const actions: SheetAction[] = [
    ...(photo ? [{ label: 'View photo', icon: ImageIcon, onPress: () => setViewing(true) }] : []),
    { label: 'Take photo', icon: Camera, onPress: () => void choose('camera') },
    { label: 'Choose from gallery', icon: Images, onPress: () => void choose('gallery') },
    ...(photo ? [{ label: 'Remove photo', icon: Trash2, danger: true, onPress: () => void remove() }] : []),
  ];

  return (
    <>
      <Pressable
        onPress={() => setMenuOpen(true)}
        disabled={busy}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={photo ? 'View or change profile photo' : 'Add profile photo'}
        accessibilityState={{ busy }}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Avatar name={name} photo={photo} size={64} />
        <View style={styles.badge}>
          {busy ? <ActivityIndicator size={12} color="#FFFFFF" /> : <Camera size={13} color="#FFFFFF" strokeWidth={2.4} />}
        </View>
      </Pressable>
      <ActionSheet visible={menuOpen} title="Profile photo" actions={actions} onClose={() => setMenuOpen(false)} />
      {viewing && photo ? <PhotoViewer name={name} photo={photo} onClose={() => setViewing(false)} /> : null}
      {picked ? <PhotoCropper photo={picked} onCancel={() => setPicked(null)} onSave={save} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  badge: {
    position: 'absolute',
    right: -5,
    bottom: -5,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.screenBg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
