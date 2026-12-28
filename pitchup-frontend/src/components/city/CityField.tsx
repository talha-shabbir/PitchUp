import { StyleSheet, View } from 'react-native';
import { AppText, Chip } from '../ui';
import { CITIES } from '../../constants/cities';
import { colors, spacing } from '../../theme';

interface Props {
  /** '' = not chosen */
  value: string;
  onChange: (city: string) => void;
  /** tapping the chosen city again empties it, for forms where that can be saved */
  clearable?: boolean;
}

/** The city buttons on a form. */
export function CityField({ value, onChange, clearable }: Props) {
  return (
    <>
      <AppText variant="label" color={colors.text} style={styles.label}>
        City
      </AppText>
      <View style={styles.chips}>
        {CITIES.map((c) => (
          <Chip key={c} label={c} selected={value === c} onPress={() => onChange(clearable && value === c ? '' : c)} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
});
