import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Trophy } from 'lucide-react-native';
import { AppText } from '../ui';
import { colors, radius, shadow, spacing } from '../../theme';
import type { InningsState, ScoringState } from '../../api/scoring';

export function ScoreHeader({ state, innings }: { state: ScoringState; innings: InningsState | undefined }) {
  const teamName = (id: string) => (id === state.home.id ? state.home.name : state.away.name);

  return (
    <View style={styles.card}>
      {innings ? (
        <>
          <AppText variant="overline" color="rgba(255,255,255,0.75)">
            {teamName(innings.battingTeamId)} · Innings {innings.number}
          </AppText>
          <View style={styles.scoreRow}>
            <AppText variant="display" color="#FFFFFF" style={styles.score}>
              {innings.runs}/{innings.wickets}
            </AppText>
            <AppText variant="bodyMedium" color="rgba(255,255,255,0.85)">
              {innings.overs}
              {state.oversPerInnings ? ` / ${state.oversPerInnings} ov` : ' ov'}
            </AppText>
          </View>
          <View style={styles.metaRow}>
            <Meta label="CRR" value={innings.runRate.toFixed(2)} />
            {innings.target ? <Meta label="Target" value={String(innings.target)} /> : null}
            {innings.requiredRunRate !== null && innings.status === 'IN_PROGRESS' ? (
              <Meta label="RRR" value={innings.requiredRunRate.toFixed(2)} />
            ) : null}
          </View>
          {innings.target && innings.status === 'IN_PROGRESS' && innings.runsNeeded !== null ? (
            <AppText variant="captionMedium" color="#FFFFFF" style={styles.need}>
              Need {innings.runsNeeded} {innings.runsNeeded === 1 ? 'run' : 'runs'} from {innings.ballsLeft}{' '}
              {innings.ballsLeft === 1 ? 'ball' : 'balls'}
            </AppText>
          ) : null}
          {innings.number === 1 && state.innings.length === 1 && state.toss ? (
            <AppText variant="caption" color="rgba(255,255,255,0.75)" style={styles.need}>
              {teamName(state.toss.winnerTeamId)} won the toss and chose to {state.toss.decision === 'BAT' ? 'bat' : 'bowl'}
            </AppText>
          ) : null}
        </>
      ) : (
        <AppText variant="title" color="#FFFFFF">
          {state.home.name} vs {state.away.name}
        </AppText>
      )}

      {state.resultText ? (
        <View style={styles.result}>
          <Trophy size={16} color={colors.primary} />
          <AppText variant="subheading" color={colors.primary}>
            {state.resultText}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <AppText variant="overline" color="rgba(255,255,255,0.7)">
        {label}
      </AppText>
      <AppText variant="subheading" color="#FFFFFF">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.md - 4, ...shadow.raised },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 },
  score: { fontSize: 40, lineHeight: 46 },
  metaRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  meta: { gap: 2 },
  need: { marginTop: spacing.xs },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: spacing.sm,
  },
});
