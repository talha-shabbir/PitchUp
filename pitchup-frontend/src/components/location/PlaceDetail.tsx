import { Pressable, StyleSheet, View } from 'react-native';
import { Map, MapPin } from 'lucide-react-native';
import { AppText, useToast } from '../ui';
import { openInMaps, placeName, type Place } from '../../lib/location';
import { colors, radius } from '../../theme';

/** Where a match is played, with a button that opens it in the maps app. */
export function PlaceDetail({ place, showMaps = true }: { place: Place; showMaps?: boolean }) {
  const toast = useToast();

  return (
    <View style={styles.row}>
      <MapPin size={15} color={colors.textMuted} />
      <AppText variant="caption" color={colors.text} style={styles.text}>
        {placeName(place)}
      </AppText>
      {showMaps ? (
        <Pressable
          onPress={() => openInMaps(place).catch(() => toast.error('Could not open maps'))}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => [styles.maps, pressed && styles.pressed]}
        >
          <Map size={13} color={colors.primary} />
          <AppText variant="label" color={colors.primary}>
            Open in Maps
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1 },
  maps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
  },
  pressed: { opacity: 0.8 },
});
