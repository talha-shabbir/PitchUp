import { useState } from 'react';
import { Pressable } from 'react-native';
import { Avatar } from '../ui';
import { PhotoViewer } from './PhotoViewer';

/** Another player's picture: tap it to see the photo full screen. */
export function PlayerPhoto({ name, photo }: { name: string; photo: string | null }) {
  const [open, setOpen] = useState(false);
  const avatar = <Avatar name={name} photo={photo} size={64} />;
  if (!photo) return avatar; // initials only, nothing to open

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`View photo of ${name}`}>
        {avatar}
      </Pressable>
      {open ? <PhotoViewer name={name} photo={photo} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
