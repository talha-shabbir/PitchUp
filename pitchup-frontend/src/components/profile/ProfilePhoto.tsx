import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View, type AlertButton } from 'react-native';
import { Camera } from 'lucide-react-native';
import { Avatar, useToast } from '../ui';
import { removeMyPhoto, uploadMyPhoto } from '../../api/user';
import { pickPhoto } from '../../lib/pickPhoto';
import { colors } from '../../theme';

interface Props {
  name: string;
  photo: string | null;
  onChange: (photo: string | null) => void;
}

/** My own picture on the Profile tab: tap it to add, change or remove the photo. */
export function ProfilePhoto({ name, photo, onChange }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const choose = async (from: 'camera' | 'gallery') => {
    setBusy(true);
    try {
      const uri = await pickPhoto(from);
      if (!uri) return;
      onChange((await uploadMyPhoto(uri)).photo);
      toast.success('Photo updated');
    } catch (err: any) {
      toast.error('Could not update photo', err.message);
    } finally {
      setBusy(false);
    }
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

  const openMenu = () => {
    const buttons: AlertButton[] = [
      { text: 'Take photo', onPress: () => void choose('camera') },
      { text: 'Choose from gallery', onPress: () => void choose('gallery') },
    ];
    if (photo) buttons.push({ text: 'Remove photo', style: 'destructive', onPress: () => void remove() });
    // Android alerts show at most 3 buttons; there you tap outside to cancel
    if (Platform.OS === 'ios' || !photo) buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile photo', undefined, buttons, { cancelable: true });
  };

  return (
    <Pressable
      onPress={openMenu}
      disabled={busy}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}
      accessibilityState={{ busy }}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Avatar name={name} photo={photo} size={64} />
      <View style={styles.badge}>
        {busy ? <ActivityIndicator size={12} color="#FFFFFF" /> : <Camera size={13} color="#FFFFFF" strokeWidth={2.4} />}
      </View>
    </Pressable>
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
