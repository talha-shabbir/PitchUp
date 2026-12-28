import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Users } from 'lucide-react-native';
import { AppText, Button, Chip, EmptyState, Screen, ScreenHeader, useToast } from '../../../components/ui';
import { LineupPicker } from '../../../components/scoring/LineupPicker';
import { getScoring, updateLineup, type ScoringState } from '../../../api/scoring';
import { validLineup } from '../../../lib/lineup';
import { colors, spacing } from '../../../theme';

/** The scorer corrects a playing XI during the match: a wrong tick or a late player. */
export default function FixLineup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [state, setState] = useState<ScoringState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [side, setSide] = useState<'home' | 'away'>('home');
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const show = (s: ScoringState, next: 'home' | 'away') => {
    setSide(next);
    setSelected(s[next].players.map((p) => p.id));
  };

  useEffect(() => {
    getScoring(id)
      .then((s) => {
        setState(s);
        setSelected(s.home.players.map((p) => p.id));
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error || (state && !(state.isScorer && state.status === 'IN_PROGRESS'))) {
    return (
      <Screen>
        <ScreenHeader back title="Playing XI" />
        <EmptyState icon={Users} title="Can't change the playing XI" message={error ?? 'Only the scorer can change it, while the match is being played.'} />
      </Screen>
    );
  }
  if (!state) {
    return (
      <Screen>
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      </Screen>
    );
  }

  const team = state[side];
  const save = async () => {
    setSaving(true);
    try {
      await updateLineup(id, team.id, selected);
      toast.success('Playing XI updated', `${team.name}: ${selected.length} players`);
      router.back();
    } catch (e: any) {
      toast.error('Not saved', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back title="Playing XI" subtitle="Fix a wrong tick or add a late player" />
      <View style={styles.chips}>
        {(['home', 'away'] as const).map((s) => (
          <Chip key={s} label={state[s].name} selected={side === s} onPress={() => show(state, s)} />
        ))}
      </View>
      <LineupPicker
        title={team.name}
        squad={[...team.players, ...team.substitutes]}
        selected={selected}
        lockedIds={team.players.filter((p) => p.locked).map((p) => p.id)}
        onChange={setSelected}
      />
      <AppText variant="caption" color={colors.textMuted}>
        Players already on the scorecard can&apos;t be removed. Save one team before switching to the other.
      </AppText>
      <Button title={`Save ${team.name}`} onPress={save} disabled={!validLineup(selected)} loading={saving} style={styles.submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  submit: { marginTop: spacing.sm },
});
