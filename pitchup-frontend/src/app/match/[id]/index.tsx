import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ban, Bandage, CalendarDays, ClipboardList, Flag, Play, Radio, Undo2, UserMinus, UserRound, UserSearch, Users, X } from 'lucide-react-native';
import { ActionSheet, AppText, Button, Card, Chip, EmptyState, Screen, ScreenHeader, SkeletonCards, useConfirm, useToast } from '../../../components/ui';
import { ScoreHeader } from '../../../components/scoring/ScoreHeader';
import { CreasePanel } from '../../../components/scoring/CreasePanel';
import { ScoringPad } from '../../../components/scoring/ScoringPad';
import { PlayerPicker } from '../../../components/scoring/PlayerPicker';
import { Scorecard } from '../../../components/scoring/Scorecard';
import { WicketSheet, type WicketData } from '../../../components/scoring/WicketSheet';
import { CancelMatchSheet } from '../../../components/match/CancelMatchSheet';
import { ResultCard } from '../../../components/match/ResultCard';
import { Detail } from '../../../components/match/MatchRequestCard';
import {
  endInnings,
  getScoring,
  recordBall,
  retireBatter,
  setPlayers,
  undoLast,
  type ExtraType,
  type LastAction,
  type ScoringState,
} from '../../../api/scoring';
import { isActiveStatus } from '../../../constants/matchStatus';
import { cancelText, formatDateTime } from '../../../lib/format';
import { haptics } from '../../../lib/haptics';
import { needsPlayersOpen } from '../../../lib/needPlayers';
import { ContactButtons } from '../../../components/contact/ContactButtons';
import { matchMessage } from '../../../lib/contact';
import { PlaceDetail } from '../../../components/location/PlaceDetail';
import { colors, radius, spacing } from '../../../theme';

const POLL_MS = 5000;

const UNDO: Record<LastAction, { title: string; message: string }> = {
  BALL: { title: 'Undo last ball?', message: 'The last delivery will be removed from the scorecard.' },
  RETIREMENT: { title: 'Undo the retirement?', message: 'The batter goes back to the crease. No ball is removed.' },
  END_INNINGS: { title: 'Reopen the innings?', message: 'The innings carries on from where you ended it. No ball is removed.' },
};

export default function LiveMatch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const confirm = useConfirm();
  const [state, setState] = useState<ScoringState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'live' | 'scorecard'>('live');
  const [wicketExtra, setWicketExtra] = useState<ExtraType | null>(null);
  const [retiring, setRetiring] = useState(false);
  // the innings situation in which the scorer chose not to wait for a hurt batter
  const [aloneIn, setAloneIn] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    if (busyRef.current) return;
    try {
      setState(await getScoring(id));
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }, [id]);

  // refresh on focus, and keep polling while the match is live
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const live = state?.status === 'IN_PROGRESS';
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [live, load]);

  const act = async (fn: () => Promise<ScoringState>) => {
    if (busyRef.current) return false; // a second tap before the first was saved
    busyRef.current = true;
    setBusy(true);
    try {
      const next = await fn();
      setState(next);
      if (next.status === 'COMPLETED' && state?.status !== 'COMPLETED') {
        haptics.success();
        toast.success('Match complete', next.resultText ?? undefined);
      }
      return true;
    } catch (e: any) {
      haptics.error();
      toast.error('Not recorded', e.message);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (error && !state) {
    return (
      <Screen>
        <ScreenHeader back title="Match" />
        <EmptyState icon={Radio} title="Couldn't load the match" message={error} actionLabel="Try again" onAction={load} />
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

  const current = state.innings.find((i) => i.status === 'IN_PROGRESS');
  const shown = current ?? state.innings.at(-1);
  const batting = current ? (current.battingTeamId === state.home.id ? state.home : state.away) : null;
  const bowling = current ? (current.bowlingTeamId === state.home.id ? state.home : state.away) : null;
  const player = (pid: string | null) => [...state.home.players, ...state.away.players].find((p) => p.id === pid);
  const [mySide, otherSide] = state.myCaptainTeamId === state.home.id ? [state.home, state.away] : [state.away, state.home];
  const place = {
    ground: state.ground,
    city: state.city ?? '',
    area: state.area ?? '',
    mapsLink: state.mapsLink ?? '',
  };
  const scoring = state.isScorer && live && current && batting && bowling;

  const undo = async () => {
    const yes = await confirm({ ...UNDO[state.lastAction ?? 'BALL'], confirmLabel: 'Undo', danger: true });
    if (yes) await act(() => undoLast(id));
  };

  const finishInnings = async () => {
    const yes = await confirm({
      title: 'End this innings?',
      message: 'Only batters who retired hurt are left. End it if none of them can bat again.',
      confirmLabel: 'End innings',
      danger: true,
    });
    if (yes) await act(() => endInnings(id));
  };

  const onWicket = async (data: WicketData) => {
    const ok = await act(() =>
      recordBall(id, {
        runs: data.runs,
        extraType: wicketExtra ?? 'NONE',
        isWicket: true,
        wicketType: data.wicketType,
        dismissedId: data.dismissedId,
        fielderId: data.fielderId,
      }),
    );
    if (ok) setWicketExtra(null);
  };

  // Last man stands: he bats on alone. If someone retired hurt could still come
  // back, the scorer first says whether to wait for them.
  const situation = current ? [current.id, current.outBatsmen.length, current.retiredBatsmen.length].join() : null;
  const alone = !!current?.loneBatsmanId && (current.retiredBatsmen.length === 0 || aloneIn === situation);

  // what the scorer has to do next
  let scorerPanel: React.ReactNode = null;
  if (scoring) {
    if (!alone && (!current.strikerId || !current.nonStrikerId)) {
      const slot = !current.strikerId ? 'strikerId' : 'nonStrikerId';
      const opening = current.legalBalls === 0 && current.outBatsmen.length === 0 && current.retiredBatsmen.length === 0;
      scorerPanel = (
        <>
          <PlayerPicker
            title={opening ? (slot === 'strikerId' ? 'Opening striker' : 'Opening non-striker') : slot === 'strikerId' ? 'New batter (on strike)' : 'New batter (non-striker)'}
            subtitle={`${batting.name} batting`}
            players={batting.players}
            hiddenIds={[...current.outBatsmen, current.strikerId, current.nonStrikerId]}
            note={(pid) => (current.retiredBatsmen.includes(pid) ? 'Retired hurt, can return' : null)}
            onPick={(pid) => void act(() => setPlayers(id, { [slot]: pid }))}
          />
          {current.loneBatsmanId ? (
            <Button title={`${player(current.loneBatsmanId)?.name ?? 'Last man'} bats on alone`} icon={UserRound} variant="outline" onPress={() => setAloneIn(situation)} style={styles.note} />
          ) : null}
          {current.canEndInnings ? <Button title="End innings" icon={Flag} variant="danger" onPress={finishInnings} disabled={busy} style={styles.note} /> : null}
        </>
      );
    } else if (!current.bowlerId) {
      scorerPanel = (
        <PlayerPicker
          title={current.legalBalls === 0 ? 'Opening bowler' : `Bowler for over ${Math.floor(current.legalBalls / 6) + 1}`}
          subtitle={`${bowling.name} bowling`}
          players={bowling.players}
          disabledReason={(pid) => (pid === current.previousOverBowlerId ? 'Bowled the last over' : null)}
          note={(pid) => {
            const b = current.bowling.find((row) => row.memberId === pid);
            return b ? `${b.overs} overs · ${b.wickets}/${b.runs}` : null;
          }}
          onPick={(pid) => void act(() => setPlayers(id, { bowlerId: pid }))}
        />
      );
    } else {
      scorerPanel = (
        <>
          <CreasePanel innings={current} bowlerName={player(current.bowlerId)?.name} />
          <View style={styles.gap} />
          <ScoringPad
            busy={busy}
            onRuns={(runs, extraType) => void act(() => recordBall(id, { runs, extraType }))}
            onWicket={(extraType) => setWicketExtra(extraType)}
            onRetire={() => setRetiring(true)}
            onUndo={undo}
          />
        </>
      );
    }
  }

  return (
    <Screen>
      <ScreenHeader back title={`${state.home.name} vs ${state.away.name}`} />
      <View style={styles.details}>
        <PlaceDetail
          place={place}
          showMaps={state.status !== 'COMPLETED' && state.status !== 'CANCELLED'}
        />
        <Detail icon={CalendarDays} text={formatDateTime(state.matchDateTime)} />
      </View>

      {/* during play the captains are both at the ground, and the scorer needs the space */}
      {state.opponentCaptain && !live ? (
        <Card style={styles.block}>
          <ContactButtons
            contact={state.opponentCaptain}
            message={matchMessage(
              { captain: mySide.captainName, team: mySide.name },
              { captain: otherSide.captainName, team: otherSide.name },
              { dateTime: formatDateTime(state.matchDateTime), place },
            )}
          />
        </Card>
      ) : null}

      {shown || state.resultText ? <ScoreHeader state={state} innings={shown} /> : null}

      {state.cancellation ? (
        <View style={styles.cancelled}>
          <Ban size={18} color={colors.error} />
          <AppText variant="bodyMedium" color={colors.error} style={styles.flex}>
            {cancelText(state.cancellation.team, state.cancellation.reason)}
          </AppText>
        </View>
      ) : null}

      {state.needsResult ? <ResultCard state={state} onChanged={load} /> : null}

      {state.status === 'CONFIRMED' && !state.result && (!state.needsResult || state.canStart) ? (
        <Card style={styles.block}>
          <AppText variant="subheading">{state.needsResult ? 'Or score it ball by ball' : 'Ready to play?'}</AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.blockText}>
            {state.canStart
              ? 'Record the toss and openers to start ball-by-ball scoring. You will be the scorer.'
              : `Scoring opens at ${new Date(state.scoringOpensAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}. Either captain can start it.`}
          </AppText>
          {state.canStart ? (
            <Button title="Start scoring" icon={Play} variant={state.needsResult ? 'outline' : 'primary'} onPress={() => router.push({ pathname: '/match/[id]/start', params: { id } })} />
          ) : null}
        </Card>
      ) : null}

      {live && state.innings.length ? (
        <View style={styles.tabs}>
          <Chip label="Live" selected={view === 'live'} onPress={() => setView('live')} />
          <Chip label="Scorecard" selected={view === 'scorecard'} onPress={() => setView('scorecard')} />
          <View style={styles.liveDot}>
            <View style={styles.dot} />
            <AppText variant="captionMedium" color={colors.error}>
              Live
            </AppText>
          </View>
        </View>
      ) : null}

      {!live || view === 'scorecard' ? (
        // finished or abandoned: whatever was scored (nothing for a typed-in result)
        state.innings.length ? (
          <View style={!live && styles.note}>
            <Scorecard state={state} />
          </View>
        ) : null
      ) : scoring ? (
        <>
          {scorerPanel}
          {/* the pad has its own undo; the pickers need one too, e.g. after a wrong retirement */}
          {state.lastAction && !((alone || (current.strikerId && current.nonStrikerId)) && current.bowlerId) ? (
            <Button title="Undo" icon={Undo2} variant="ghost" onPress={undo} disabled={busy} style={styles.note} />
          ) : null}
          <Button
            title="Change playing XI"
            icon={Users}
            variant="ghost"
            onPress={() => router.push({ pathname: '/match/[id]/lineup', params: { id } })}
            style={styles.note}
          />
        </>
      ) : current ? (
        <>
          <CreasePanel innings={current} bowlerName={player(current.bowlerId)?.name} />
          <AppText variant="caption" color={colors.textMuted} align="center" style={styles.note}>
            Updates automatically every few seconds.
          </AppText>
        </>
      ) : null}

      {state.status === 'COMPLETED' ? (
        <Button
          title={state.result ? 'View result' : 'Full scorecard'}
          icon={ClipboardList}
          onPress={() => router.push({ pathname: '/match/[id]/scorecard', params: { id } })}
          style={styles.note}
        />
      ) : null}

      {state.isScorer && state.status === 'COMPLETED' ? (
        <Button title={state.lastAction === 'END_INNINGS' ? 'Reopen the innings' : 'Undo last ball'} icon={Undo2} variant="ghost" onPress={undo} style={styles.note} />
      ) : null}

      {state.myCaptainTeamId && needsPlayersOpen(state) ? (
        <Button
          title="Short of players? Find some"
          icon={UserSearch}
          variant="outline"
          onPress={() => router.push({ pathname: '/match/[id]/players', params: { id } })}
          style={styles.note}
        />
      ) : null}
      {/* once its time has passed, "Not played" on the result card does this */}
      {state.myCaptainTeamId && isActiveStatus(state.status) && !state.needsResult ? (
        <>
          <Button title={live ? 'Abandon match' : 'Cancel match'} icon={X} variant="danger" onPress={() => setCancelOpen(true)} disabled={busy} style={styles.note} />
          <CancelMatchSheet matchId={id} visible={cancelOpen} started={live} onClose={() => setCancelOpen(false)} onCancelled={load} />
        </>
      ) : null}

      <WicketSheet
        visible={wicketExtra !== null}
        extraType={wicketExtra ?? 'NONE'}
        striker={player(current?.loneBatsmanId ?? current?.strikerId ?? null)}
        nonStriker={current?.loneBatsmanId ? undefined : player(current?.nonStrikerId ?? null)}
        fielders={bowling?.players ?? []}
        substitutes={bowling?.substitutes ?? []}
        busy={busy}
        onClose={() => setWicketExtra(null)}
        onConfirm={onWicket}
      />
      <ActionSheet
        visible={retiring}
        title="Who is retiring?"
        actions={[current?.strikerId, current?.nonStrikerId].flatMap((pid) =>
          pid
            ? [
                { label: `${player(pid)?.name}: hurt, may bat again`, icon: Bandage, onPress: () => void act(() => retireBatter(id, pid, false)) },
                { label: `${player(pid)?.name}: out, counts as a wicket`, icon: UserMinus, onPress: () => void act(() => retireBatter(id, pid, true)) },
              ]
            : [],
        )}
        onClose={() => setRetiring(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  details: { gap: 6, marginTop: -spacing.sm, marginBottom: spacing.sm },
  block: { marginTop: spacing.sm, gap: spacing.xs },
  blockText: { marginBottom: spacing.xs },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: spacing.sm },
  liveDot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.error },
  cancelled: { flexDirection: 'row', gap: 10, backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: 14, marginTop: spacing.sm },
  flex: { flex: 1 },
  gap: { height: spacing.sm - 4 },
  note: { marginTop: spacing.sm },
});
