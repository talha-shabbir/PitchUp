import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { AppText, Button, Card, Chip, EmptyState, Input, Screen, ScreenHeader, useToast } from '../../../components/ui';
import { getScoring, type ScoringState } from '../../../api/scoring';
import { enterResult, type TeamScore } from '../../../api/result';
import { colors, spacing } from '../../../theme';

type Score = { runs: string; wickets: string; overs: string };
const EMPTY: Score = { runs: '', wickets: '', overs: '' };
const isWhole = (text: string) => /^\d+$/.test(text.trim());

/** null = left empty, undefined = only half filled in or not a number */
function readScore(teamId: string, s: Score): TeamScore | null | undefined {
  const { runs, wickets, overs } = s;
  if (!runs.trim() && !wickets.trim() && !overs.trim()) return null;
  if (!isWhole(runs) || !isWhole(wickets) || !overs.trim()) return undefined;
  return { teamId, runs: Number(runs), wickets: Number(wickets), overs: overs.trim() };
}

/** A captain adds the result of a match nobody scored. Only the winner is required. */
export default function AddResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [state, setState] = useState<ScoringState | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** a team id, 'TIE', or null while nothing is chosen */
  const [winner, setWinner] = useState<string | null>(null);
  const [marginType, setMarginType] = useState<'RUNS' | 'WICKETS'>('RUNS');
  const [margin, setMargin] = useState('');
  const [homeScore, setHomeScore] = useState(EMPTY);
  const [awayScore, setAwayScore] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getScoring(id)
      .then(setState)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error || (state && !(state.needsResult && !state.result && state.myCaptainTeamId))) {
    return (
      <Screen>
        <ScreenHeader back title="Add result" />
        <EmptyState
          icon={Trophy}
          title="Can't add a result"
          message={error ?? 'Only a captain can add one, after the match time and if it has no result yet.'}
        />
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

  const other = state.myCaptainTeamId === state.home.id ? state.away : state.home;
  const hasMargin = winner !== null && winner !== 'TIE' && margin.trim() !== '';

  const save = async () => {
    if (!winner) return;
    if (hasMargin && !isWhole(margin)) return toast.error('Check the margin', 'Enter it as a number, or leave it empty.');
    const scores = [readScore(state.home.id, homeScore), readScore(state.away.id, awayScore)];
    if (scores.includes(undefined)) {
      return toast.error('Check the scores', 'Fill in runs, wickets and overs for a team, or leave all three empty.');
    }
    setSaving(true);
    try {
      await enterResult(id, {
        winnerTeamId: winner === 'TIE' ? null : winner,
        ...(hasMargin ? { margin: Number(margin), marginType } : {}),
        scores: scores.filter((s): s is TeamScore => !!s),
      });
      toast.success('Result added', `${other.name}'s captain has 3 days to confirm it.`);
      router.back();
    } catch (e: any) {
      toast.error('Not saved', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back title="Add result" subtitle={`${state.home.name} vs ${state.away.name}`} />

      <Card style={styles.section}>
        <AppText variant="subheading">Who won?</AppText>
        <View style={styles.chips}>
          {[state.home, state.away].map((t) => (
            <Chip key={t.id} label={t.name} selected={winner === t.id} onPress={() => setWinner(t.id)} />
          ))}
          <Chip label="Tie" selected={winner === 'TIE'} onPress={() => setWinner('TIE')} />
        </View>
      </Card>

      {winner && winner !== 'TIE' ? (
        <Card style={styles.section}>
          <AppText variant="subheading">Won by how much? (optional)</AppText>
          <View style={styles.chips}>
            <Chip label="Runs" selected={marginType === 'RUNS'} onPress={() => setMarginType('RUNS')} />
            <Chip label="Wickets" selected={marginType === 'WICKETS'} onPress={() => setMarginType('WICKETS')} />
          </View>
          <Input
            value={margin}
            onChangeText={setMargin}
            keyboardType="number-pad"
            maxLength={3}
            placeholder={marginType === 'RUNS' ? 'e.g. 12' : 'e.g. 4'}
            accessibilityLabel={marginType === 'RUNS' ? 'Runs won by' : 'Wickets won by'}
          />
        </Card>
      ) : null}

      <Card style={styles.section}>
        <AppText variant="subheading">Scores (optional)</AppText>
        <ScoreRow team={state.home.name} value={homeScore} onChange={setHomeScore} />
        <ScoreRow team={state.away.name} value={awayScore} onChange={setAwayScore} />
      </Card>

      <AppText variant="caption" color={colors.textMuted}>
        {other.name}&apos;s captain is asked to confirm. This changes team records only, not players&apos; runs and wickets.
      </AppText>
      <Button title="Save result" icon={Trophy} onPress={save} disabled={!winner} loading={saving} style={styles.submit} />
    </Screen>
  );
}

function ScoreRow({ team, value, onChange }: { team: string; value: Score; onChange: (s: Score) => void }) {
  return (
    <View style={styles.score}>
      <AppText variant="label" color={colors.text}>
        {team}
      </AppText>
      <View style={styles.fields}>
        {(['runs', 'wickets', 'overs'] as const).map((field) => (
          <View key={field} style={styles.field}>
            <Input
              value={value[field]}
              onChangeText={(text) => onChange({ ...value, [field]: text })}
              keyboardType={field === 'overs' ? 'decimal-pad' : 'number-pad'}
              maxLength={field === 'overs' ? 4 : field === 'runs' ? 3 : 2}
              placeholder={field[0].toUpperCase() + field.slice(1)}
              accessibilityLabel={`${team} ${field}`}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  section: { marginBottom: spacing.sm, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  score: { gap: 6, marginTop: 4 },
  fields: { flexDirection: 'row', gap: 8 },
  field: { flex: 1 },
  submit: { marginTop: spacing.sm },
});
