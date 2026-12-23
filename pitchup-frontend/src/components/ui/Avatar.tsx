import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { photoUrl } from '../../config';
import { colors } from '../../theme';
import { AppText } from './AppText';

// Initials on a tinted square; the colour is stable for a given name.
// A photo is drawn on top, so the initials show while it loads or if it fails.
const TINTS = [
  { bg: '#E8F3EA', fg: '#1B5E20' },
  { bg: '#EAF2FF', fg: '#1D4ED8' },
  { bg: '#FFF1E6', fg: '#C2410C' },
  { bg: '#F3EEFF', fg: '#6D28D9' },
  { bg: '#E6F7F6', fg: '#0F766E' },
];

interface AvatarProps {
  name?: string | null;
  /** file name of the player's photo, as sent by the API */
  photo?: string | null;
  size?: number;
}

export function Avatar({ name: rawName, photo, size = 44 }: AvatarProps) {
  // Show "?" instead of crashing if a name is ever missing.
  const name = rawName ?? '';
  const words = name.trim().split(/\s+/);
  const initials = ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
  const hash = [...name].reduce((h, c) => h + c.charCodeAt(0), 0);
  const tint = TINTS[hash % TINTS.length];
  const fontSize = size * 0.36;
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: tint.bg }]}>
      {/* line height grows with the letters, otherwise big avatars cut off their tops */}
      <AppText variant="subheading" color={tint.fg} style={{ fontSize, lineHeight: Math.ceil(fontSize * 1.25) }}>
        {initials}
      </AppText>
      {photo ? <Image source={{ uri: photoUrl(photo) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
});
