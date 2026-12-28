import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Card } from '../ui';
import { colors, radius, spacing } from '../../theme';
import type { InningsState } from '../../api/scoring';

export function CreasePanel({ innings, bowlerName }: { innings: InningsState; /** for a bowler with no ball yet */ bowlerName?: string }) {
  const bat = (id: string | null) => innings.batting.find((r) => r.memberId === id);
  const bowler = innings.bowling.find((r) => r.memberId === innings.bowlerId);
  // the last man has no partner to wait for and is always on strike
  const batters = innings.loneBatsmanId
    ? [{ row: bat(innings.loneBatsmanId), onStrike: true }]
    : [
        { row: bat(innings.strikerId), onStrike: true },
        { row: bat(innings.nonStrikerId), onStrike: false },
      ];

  return (
    <Card>
      <View style={styles.headRow}>
        <AppText variant="overline" color={colors.textSubtle} style={styles.flex}>
          Batter
        </AppText>
        <AppText variant="overline" color={colors.textSubtle} style={styles.num}>
          R
        </AppText>
        <AppText variant="overline" color={colors.textSubtle} style={styles.num}>
          B
        </AppText>
        <AppText variant="overline" color={colors.textSubtle} style={styles.num}>
          SR
        </AppText>
      </View>
      {batters.map(({ row, onStrike }, i) => (
        <View key={i} style={styles.row}>
          <AppText variant="subheading" style={styles.flex} numberOfLines={1} color={row ? colors.textDark : colors.textSubtle}>
            {row ? row.name : 'Waiting for batter'}
            {row && onStrike ? <AppText variant="subheading" color={colors.primary}> *</AppText> : null}
          </AppText>
          <AppText variant="subheading" style={styles.num}>
            {row?.runs ?? '-'}
          </AppText>
          <AppText variant="body" color={colors.textMuted} style={styles.num}>
            {row?.balls ?? '-'}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} style={styles.num}>
            {row ? row.strikeRate.toFixed(0) : '-'}
          </AppText>
        </View>
      ))}

      {innings.loneBatsmanId ? (
        <AppText variant="caption" color={colors.textMuted}>
          Last man standing, batting alone
        </AppText>
      ) : null}

      <View style={styles.divider} />
      <View style={styles.row}>
        <AppText variant="subheading" style={styles.flex} numberOfLines={1} color={bowler || innings.bowlerId ? colors.textDark : colors.textSubtle}>
          {bowler?.name ?? (innings.bowlerId ? (bowlerName ?? 'Bowler') : 'Waiting for bowler')}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {bowler ? `${bowler.overs}-${bowler.maidens}-${bowler.runs}-${bowler.wickets}` : ''}
        </AppText>
      </View>

      {innings.thisOver.length ? (
        <View style={styles.over}>
          <AppText variant="overline" color={colors.textSubtle}>
            This over
          </AppText>
          <View style={styles.balls}>
            {innings.thisOver.map((b, i) => (
              <View
                key={i}
                style={[
                  styles.ball,
                  b.isWicket && styles.ballWicket,
                  !b.isWicket && (b.label === '4' || b.label === '6') && styles.ballBoundary,
                  !b.isWicket && b.extraType !== 'NONE' && styles.ballExtra,
                ]}
              >
                <AppText
                  variant="label"
                  color={b.isWicket || b.label === '4' || b.label === '6' ? '#FFFFFF' : colors.textDark}
                  style={styles.ballText}
                >
                  {b.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  flex: { flex: 1 },
  num: { width: 40, textAlign: 'right' },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: 6 },
  over: { marginTop: spacing.xs, gap: 8 },
  balls: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ball: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.pillBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ballBoundary: { backgroundColor: colors.primary },
  ballWicket: { backgroundColor: colors.error },
  ballExtra: { backgroundColor: colors.warningBg },
  ballText: { fontSize: 12 },
});
