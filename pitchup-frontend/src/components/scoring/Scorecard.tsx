import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import { colors, spacing } from '../../theme';
import type { InningsState, ScoringState } from '../../api/scoring';

export function Scorecard({ state }: { state: ScoringState }) {
  const teamName = (id: string) => (id === state.home.id ? state.home.name : state.away.name);
  if (state.innings.length === 0) {
    return (
      <AppText variant="caption" color={colors.textMuted} align="center" style={styles.empty}>
        The scorecard appears once the match starts.
      </AppText>
    );
  }
  return (
    <View style={styles.wrap}>
      {state.innings.map((inn) => (
        <InningsCard key={inn.id} innings={inn} teamName={teamName(inn.battingTeamId)} battingPlayers={inn.battingTeamId === state.home.id ? state.home.players : state.away.players} />
      ))}
    </View>
  );
}

function InningsCard({
  innings,
  teamName,
  battingPlayers,
}: {
  innings: InningsState;
  teamName: string;
  battingPlayers: { id: string; name: string }[];
}) {
  const batted = new Set(innings.batting.map((r) => r.memberId));
  const yetToBat = battingPlayers.filter((p) => !batted.has(p.id));
  const e = innings.extras;

  return (
    <Card padded={false}>
      <View style={styles.head}>
        <AppText variant="subheading" style={styles.flex}>
          {teamName}
        </AppText>
        <AppText variant="subheading">
          {innings.runs}/{innings.wickets}{' '}
          <AppText variant="caption" color={colors.textMuted}>
            ({innings.overs} ov)
          </AppText>
        </AppText>
      </View>

      <Row header cells={['Batter', 'R', 'B', '4s', '6s', 'SR']} />
      {innings.batting.map((r) => {
        const notOut = !r.isOut;
        const atCrease = r.memberId === innings.strikerId || r.memberId === innings.nonStrikerId;
        return (
          <View key={r.memberId} style={styles.batRow}>
            <Row
              cells={[r.name + (atCrease && innings.status === 'IN_PROGRESS' ? '*' : ''), r.runs, r.balls, r.fours, r.sixes, r.strikeRate.toFixed(1)]}
              bold
            />
            <AppText variant="caption" color={colors.textMuted} style={styles.dismissal}>
              {r.dismissal ?? (notOut ? 'not out' : '')}
            </AppText>
          </View>
        );
      })}

      <View style={styles.line}>
        <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
          Extras
        </AppText>
        <AppText variant="caption">
          {e.total} (wd {e.wides}, nb {e.noBalls}, b {e.byes}, lb {e.legByes})
        </AppText>
      </View>
      <View style={styles.line}>
        <AppText variant="subheading" style={styles.flex}>
          Total
        </AppText>
        <AppText variant="subheading">
          {innings.runs}/{innings.wickets} ({innings.overs} ov, RR {innings.runRate.toFixed(2)})
        </AppText>
      </View>

      {yetToBat.length ? (
        <View style={styles.block}>
          <AppText variant="overline" color={colors.textSubtle}>
            Yet to bat
          </AppText>
          <AppText variant="caption" color={colors.text}>
            {yetToBat.map((p) => p.name).join(', ')}
          </AppText>
        </View>
      ) : null}

      {innings.fallOfWickets.length ? (
        <View style={styles.block}>
          <AppText variant="overline" color={colors.textSubtle}>
            Fall of wickets
          </AppText>
          <AppText variant="caption" color={colors.text}>
            {innings.fallOfWickets.map((f) => `${f.runs}-${f.wicket} (${f.batsman}, ${f.overs})`).join(' · ')}
          </AppText>
        </View>
      ) : null}

      {innings.bowling.length ? (
        <>
          <Row header cells={['Bowler', 'O', 'M', 'R', 'W', 'Econ']} />
          {innings.bowling.map((r) => (
            <Row key={r.memberId} cells={[r.name, r.overs, r.maidens, r.runs, r.wickets, r.economy.toFixed(1)]} bold />
          ))}
        </>
      ) : null}
      <View style={styles.bottomPad} />
    </Card>
  );
}

function Row({ cells, header, bold }: { cells: (string | number)[]; header?: boolean; bold?: boolean }) {
  const [first, ...rest] = cells;
  return (
    <View style={[styles.row, header && styles.headerRow]}>
      <AppText
        variant={header ? 'overline' : bold ? 'bodyMedium' : 'body'}
        color={header ? colors.textSubtle : colors.textDark}
        style={styles.flex}
        numberOfLines={1}
      >
        {first}
      </AppText>
      {rest.map((c, i) => (
        <AppText
          key={i}
          variant={header ? 'overline' : 'caption'}
          color={header ? colors.textSubtle : i === 0 ? colors.textDark : colors.textMuted}
          style={[styles.cell, i === rest.length - 1 && styles.lastCell]}
        >
          {c}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  empty: { marginTop: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingTop: 8 },
  headerRow: { backgroundColor: colors.surface, paddingBottom: 6, marginTop: 4 },
  batRow: { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.divider },
  dismissal: { paddingHorizontal: spacing.sm, marginTop: 1 },
  cell: { width: 34, textAlign: 'right' },
  lastCell: { width: 46 },
  line: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.divider },
  block: { paddingHorizontal: spacing.sm, paddingVertical: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.divider },
  bottomPad: { height: 8 },
});
