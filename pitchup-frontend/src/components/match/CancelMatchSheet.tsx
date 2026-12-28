import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Button, Chip, Input, Sheet, useToast } from '../ui';
import { updateMatchStatus } from '../../api/match';
import { colors, spacing } from '../../theme';

const REASONS = ['Rain', 'Not enough players', 'Ground not available'];
const MAX_REASON = 120;

interface Props {
  matchId: string;
  visible: boolean;
  /** already being played, so it is abandoned rather than cancelled */
  started: boolean;
  onClose: () => void;
  onCancelled: () => void;
}

/** Asks a captain why, then cancels the match. The reason may be left out. */
export function CancelMatchSheet({ matchId, visible, started, onClose, onCancelled }: Props) {
  const toast = useToast();
  const [chosen, setChosen] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const verb = started ? 'Abandon' : 'Cancel';

  const submit = async () => {
    setBusy(true);
    try {
      await updateMatchStatus(matchId, 'CANCELLED', other.trim() || chosen || undefined);
      toast.show(started ? 'Match abandoned' : 'Match cancelled', { message: 'The other team has been told.' });
      onClose();
      onCancelled();
    } catch (e: any) {
      toast.error(`Could not ${verb.toLowerCase()} the match`, e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={`${verb} this match?`}
      message={started ? 'Scoring stops and there will be no result. This cannot be undone.' : 'Both teams are told. This cannot be undone.'}
      onClose={onClose}
    >
      <AppText variant="label" color={colors.text} style={styles.label}>
        Why? (optional)
      </AppText>
      <View style={styles.chips}>
        {REASONS.map((r) => (
          <Chip
            key={r}
            label={r}
            selected={chosen === r && !other.trim()}
            onPress={() => {
              setChosen(chosen === r && !other.trim() ? null : r);
              setOther('');
            }}
          />
        ))}
      </View>
      <Input placeholder="Or write another reason" value={other} onChangeText={setOther} maxLength={MAX_REASON} />
      <View style={styles.buttons}>
        <Button title="Keep match" variant="outline" onPress={onClose} disabled={busy} style={styles.button} />
        <Button title={`${verb} match`} variant="danger" onPress={submit} loading={busy} style={styles.button} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.xs },
  button: { flex: 1 },
});
