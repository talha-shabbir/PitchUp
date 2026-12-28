import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { AppText, Button, Card, useConfirm, useToast } from '../ui';
import { confirmResult, removeResult } from '../../api/result';
import { updateMatchStatus } from '../../api/match';
import type { ScoringState } from '../../api/scoring';
import { formatDateTime } from '../../lib/format';
import { colors, spacing } from '../../theme';

/** On a match whose time has passed: add the result, or answer the one that was added. */
export function ResultCard({ state, onChanged }: { state: ScoringState; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const { result, myCaptainTeamId } = state;
  const nameOf = (teamId: string) => (teamId === state.home.id ? state.home.name : state.away.name);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
    } catch (e: any) {
      toast.error('Not saved', e.message);
    } finally {
      // after an error too: the other captain may have changed it meanwhile
      await onChanged();
      setBusy(false);
    }
  };

  if (!result) {
    const notPlayed = async () => {
      const yes = await confirm({
        title: 'Was this match not played?',
        message: 'It will be marked as cancelled for both teams. This cannot be undone.',
        confirmLabel: 'Not played',
        cancelLabel: 'Go back',
        danger: true,
      });
      if (yes) await run(() => updateMatchStatus(state.id, 'CANCELLED'), 'Match cancelled');
    };
    return (
      <Card style={styles.card}>
        <AppText variant="subheading">{myCaptainTeamId ? 'How did it finish?' : 'No result yet'}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {myCaptainTeamId
            ? 'If nobody kept score, just add the result. The other captain confirms it.'
            : 'Either captain can add the result of this match.'}
        </AppText>
        {myCaptainTeamId ? (
          <View style={styles.actions}>
            <Button
              title="Add result"
              icon={Trophy}
              disabled={busy}
              onPress={() => router.push({ pathname: '/match/[id]/result', params: { id: state.id } })}
              style={styles.action}
            />
            <Button title="Not played" variant="ghost" disabled={busy} onPress={notPlayed} style={styles.action} />
          </View>
        ) : null}
      </Card>
    );
  }

  const mine = result.enteredByTeamId === myCaptainTeamId;
  const waitingFor = nameOf(result.enteredByTeamId === state.home.id ? state.away.id : state.home.id);

  const agree = async () => {
    const yes = await confirm({
      title: `${result.text}?`,
      message: 'It will count in the record of both teams. This cannot be undone.',
      confirmLabel: 'Confirm result',
      cancelLabel: 'Not now',
    });
    if (yes) await run(() => confirmResult(state.id, result.id), 'Result confirmed');
  };
  const remove = async () => {
    const yes = await confirm({
      title: mine ? 'Take back this result?' : 'Is this result wrong?',
      message: mine ? 'You can add it again.' : `${nameOf(result.enteredByTeamId)} will be told, and either captain can add it again.`,
      confirmLabel: mine ? 'Take back' : 'Wrong result',
      cancelLabel: 'Go back',
      danger: true,
    });
    if (yes) await run(() => removeResult(state.id, result.id), mine ? 'Result taken back' : 'Marked as wrong');
  };

  return (
    <Card style={styles.card}>
      <AppText variant="overline" color={colors.textSubtle}>
        Added by {nameOf(result.enteredByTeamId)}
      </AppText>
      <AppText variant="heading">{result.text}</AppText>
      {result.scores.map((s) => (
        <AppText key={s.teamId} variant="body">
          {nameOf(s.teamId)}: {s.runs}/{s.wickets} ({s.overs} ov)
        </AppText>
      ))}
      <AppText variant="caption" color={colors.textMuted}>
        {myCaptainTeamId && !mine ? 'Is this right?' : `Waiting for ${waitingFor}'s captain to confirm.`} It is accepted automatically on{' '}
        {formatDateTime(result.acceptsAt)}.
      </AppText>
      {!myCaptainTeamId ? null : mine ? (
        <Button title="Take back" variant="ghost" size="sm" disabled={busy} onPress={remove} />
      ) : (
        <View style={styles.actions}>
          <Button title="Confirm" loading={busy} onPress={agree} style={styles.action} />
          <Button title="Wrong result" variant="danger" disabled={busy} onPress={remove} style={styles.action} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.sm, gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  action: { flex: 1 },
});
