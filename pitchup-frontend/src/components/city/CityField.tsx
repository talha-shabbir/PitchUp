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
  required?: boolean;
  error?: string | null;
}

/** The city buttons on a form. */
export function CityField({ value, onChange, clearable, required, error }: Props) {
  return (
    <>
      <AppText variant="label" color={colors.text} style={styles.label}>
        City
        {required ? <AppText variant="label" color={colors.error}> *</AppText> : null}
      </AppText>
      <View style={[styles.chips, !!error && styles.chipsWithError]}>
        {CITIES.map((c) => (
          <Chip key={c} label={c} selected={value === c} onPress={() => onChange(clearable && value === c ? '' : c)} />
        ))}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.error} style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  chipsWithError: { marginBottom: 6 },
  error: { marginBottom: spacing.sm },
});
