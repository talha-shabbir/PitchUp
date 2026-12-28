import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';
import { Chip } from './Chip';

interface Props<T extends string> {
  label: string;
  options: readonly T[];
  labels: Record<T, string>;
  /** null = nothing chosen */
  value: T | null;
  /** tapping the chosen one again empties the field */
  onChange: (value: T | null) => void;
}

/** An optional choice on a form, shown as buttons. */
export function ChipField<T extends string>({ label, options, labels, value, onChange }: Props<T>) {
  return (
    <>
      <AppText variant="label" color={colors.text} style={styles.label}>
        {label}
      </AppText>
      <View style={styles.chips}>
        {options.map((o) => (
          <Chip key={o} label={labels[o]} selected={value === o} onPress={() => onChange(value === o ? null : o)} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
});
