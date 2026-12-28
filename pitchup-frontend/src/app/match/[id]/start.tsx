import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Minus, Play, Plus } from 'lucide-react-native';
import { AppText, Button, Card, Chip, EmptyState, Screen, ScreenHeader, SkeletonCards, useToast } from '../../../components/ui';
import { LineupPicker } from '../../../components/scoring/LineupPicker';
import { PlayerPicker } from '../../../components/scoring/PlayerPicker';
import { getScoring, startMatch, type ScoringState } from '../../../api/scoring';
import { MAX_PLAYERS, MIN_PLAYERS, defaultLineup, validLineup } from '../../../lib/lineup';
import { colors, radius, spacing } from '../../../theme';

const DEFAULT_OVERS: Record<string, number> = { T20: 20, ODI: 50, TAPE_BALL: 10 };

export default function StartMatch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [state, setState] = useState<ScoringState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tossWinner, setTossWinner] = useState<string | null>(null);
  const [decision, setDecision] = useState<'BAT' | 'BOWL' | null>(null);
  const [overs, setOvers] = useState(20);
  const [homeXi, setHomeXi] = useState<string[]>([]);
  const [awayXi, setAwayXi] = useState<string[]>([]);
  const [lastManStands, setLastManStands] = useState(false);
  const [striker, setStriker] = useState<string | null>(null);
  const [nonStriker, setNonStriker] = useState<string | null>(null);
  const [bowler, setBowler] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    getScoring(id)
      .then((s) => {
        setState(s);
        setHomeXi(defaultLineup(s.home.players));
        setAwayXi(defaultLineup(s.away.players));
        setOvers(DEFAULT_OVERS[s.format ?? ''] ?? 20);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  // unticking someone who was already chosen to open clears that choice
  const changeXi = (save: (ids: string[]) => void) => (ids: string[]) => {
    const others = save === setHomeXi ? awayXi : homeXi;
    const playing = (pid: string | null) => (pid && [...ids, ...others].includes(pid) ? pid : null);
    save(ids);
    setStriker(playing);
    setNonStriker(playing);
    setBowler(playing);
  };

  const sides = useMemo(() => {
    if (!state || !tossWinner || !decision) return null;
    const winner = tossWinner === state.home.id ? state.home : state.away;
    const loser = winner === state.home ? state.away : state.home;
    return decision === 'BAT' ? { batting: winner, bowling: loser } : { batting: loser, bowling: winner };
  }, [state, tossWinner, decision]);

  const changeSides = (fn: () => void) => {
    fn();
    setStriker(null);
    setNonStriker(null);
    setBowler(null);
  };

  const start = async () => {
    if (!tossWinner || !decision || !striker || !nonStriker || !bowler) return;
    setStarting(true);
    try {
      await startMatch(id, { tossWinnerTeamId: tossWinner, tossDecision: decision, oversPerInnings: overs, lastManStands, homePlayerIds: homeXi, awayPlayerIds: awayXi, strikerId: striker, nonStrikerId: nonStriker, bowlerId: bowler });
      toast.success('Match started', 'Good luck to both teams!');
      router.replace({ pathname: '/match/[id]', params: { id } });
    } catch (e: any) {
      toast.error('Could not start the match', e.message);
    } finally {
      setStarting(false);
    }
  };

  if (error) {
    return (
      <Screen>
        <ScreenHeader back title="Start match" />
        <EmptyState icon={Play} title="Couldn't load the match" message={error} />
      </Screen>
    );
  }
  if (!state) {
    return (
      <Screen>
        <SkeletonCards />
      </Screen>
    );
  }
  if (!state.canStart) {
    const opens = new Date(state.scoringOpensAt).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    return (
      <Screen>
        <ScreenHeader back title="Start match" />
        <EmptyState
          icon={Play}
          title={state.status === 'CONFIRMED' ? 'Not time yet' : 'This match cannot be started'}
          message={state.status === 'CONFIRMED' ? `Scoring opens at ${opens}, 30 minutes before the start.` : `The match is ${state.status.toLowerCase().replace('_', ' ')}.`}
        />
      </Screen>
    );
  }

  const picked = validLineup(homeXi) && validLineup(awayXi);
  const xi = (team: ScoringState['home']) => {
    const ids = team === state.home ? homeXi : awayXi;
    return team.players.filter((p) => ids.includes(p.id));
  };
  const ready = picked && !!(tossWinner && decision && striker && nonStriker && bowler);

  return (
    <Screen>
      <ScreenHeader back title="Start match" subtitle={`${state.home.name} vs ${state.away.name} · ${state.ground}`} />

      <Card style={styles.section}>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Who won the toss?
        </AppText>
        <View style={styles.chips}>
          {[state.home, state.away].map((t) => (
            <Chip key={t.id} label={t.name} selected={tossWinner === t.id} onPress={() => changeSides(() => setTossWinner(t.id))} />
          ))}
        </View>
        <AppText variant="label" color={colors.text} style={styles.label}>
          They chose to
        </AppText>
        <View style={styles.chips}>
          <Chip label="Bat first" selected={decision === 'BAT'} onPress={() => changeSides(() => setDecision('BAT'))} />
          <Chip label="Bowl first" selected={decision === 'BOWL'} onPress={() => changeSides(() => setDecision('BOWL'))} />
        </View>
        <AppText variant="label" color={colors.text} style={styles.label}>
          Overs per innings
        </AppText>
        <View style={styles.stepper}>
          <Pressable onPress={() => setOvers((o) => Math.max(1, o - 1))} style={styles.stepBtn} accessibilityLabel="Fewer overs">
            <Minus size={18} color={colors.textDark} />
          </Pressable>
          <AppText variant="title" style={styles.overs}>
            {overs}
          </AppText>
          <Pressable onPress={() => setOvers((o) => Math.min(50, o + 1))} style={styles.stepBtn} accessibilityLabel="More overs">
            <Plus size={18} color={colors.textDark} />
          </Pressable>
          <View style={styles.presets}>
            {[5, 10, 20].map((n) => (
              <Chip key={n} label={String(n)} selected={overs === n} onPress={() => setOvers(n)} />
            ))}
          </View>
        </View>
        <Pressable
          onPress={() => setLastManStands((on) => !on)}
          accessibilityRole="switch"
          accessibilityState={{ checked: lastManStands }}
          accessibilityLabel="Last man stands"
          style={styles.rule}
        >
          <View style={styles.flex}>
            <AppText variant="label" color={colors.text}>
              Last man stands
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              The last batter keeps batting alone, until everyone is out.
            </AppText>
          </View>
          <Switch
            value={lastManStands}
            onValueChange={setLastManStands}
            trackColor={{ true: colors.primary, false: colors.borderStrong }}
            thumbColor="#FFFFFF"
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        </Pressable>
      </Card>

      {sides ? (
        <>
          <AppText variant="heading" style={styles.sectionTitle}>
            Who is playing?
          </AppText>
          <LineupPicker title={state.home.name} squad={state.home.players} selected={homeXi} onChange={changeXi(setHomeXi)} />
          <LineupPicker title={state.away.name} squad={state.away.players} selected={awayXi} onChange={changeXi(setAwayXi)} />
          <AppText variant="caption" color={colors.textMuted} style={styles.xiNote}>
            {!picked
              ? `Tick ${MIN_PLAYERS} to ${MAX_PLAYERS} players for each team.`
              : homeXi.length !== awayXi.length
                ? `The teams are uneven: ${state.home.name} have ${homeXi.length}, ${state.away.name} have ${awayXi.length}. You can still play.`
                : `${homeXi.length} players each.`}
          </AppText>
        </>
      ) : null}

      {sides && picked ? (
        <>
          <AppText variant="heading" style={styles.sectionTitle}>
            {sides.batting.name} bat first
          </AppText>
          <PlayerPicker title="Striker" subtitle="Faces the first ball" players={xi(sides.batting)} selectedId={striker} hiddenIds={[nonStriker]} collapsible onPick={setStriker} />
          <PlayerPicker title="Non-striker" players={xi(sides.batting)} selectedId={nonStriker} hiddenIds={[striker]} collapsible onPick={setNonStriker} />
          <PlayerPicker title={`Opening bowler (${sides.bowling.name})`} players={xi(sides.bowling)} selectedId={bowler} collapsible onPick={setBowler} />
        </>
      ) : !sides ? (
        <AppText variant="caption" color={colors.textMuted} align="center" style={styles.hint}>
          Choose the toss result to pick the teams and openers.
        </AppText>
      ) : null}

      <Button title="Start match" icon={Play} onPress={start} disabled={!ready} loading={starting} style={styles.submit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.sm },
  sectionTitle: { marginVertical: spacing.xs },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overs: { minWidth: 36, textAlign: 'center' },
  presets: { flexDirection: 'row', gap: 6, marginLeft: 'auto' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  flex: { flex: 1 },
  xiNote: { marginBottom: spacing.sm },
  hint: { marginVertical: spacing.md },
  submit: { marginTop: spacing.xs },
});
