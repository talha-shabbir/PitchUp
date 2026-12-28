import { useState } from 'react';
import { Image, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { Trophy } from 'lucide-react-native';
import { photoUrl } from '../../config';
import type { ScoringState } from '../../api/scoring';
import { formatDate, formatName, initialsOf, oversName } from '../../lib/format';
import { colors, fonts } from '../../theme';

type Potm = NonNullable<NonNullable<ScoringState['summary']>['playerOfTheMatch']>;

const ON_GREEN = '#D5E6D8'; // softer than white, for the details and the losing side

interface Props {
  state: ScoringState;
  /** every size below is for a card 360 wide and grows with this */
  width: number;
  /** laid out, and the photo has loaded or failed: ready to be captured */
  onReady: () => void;
}

/** The scorecard picture people share. Drawn off screen, then captured. */
export function ShareCard({ state, width, onReady }: Props) {
  const u = width / 360;
  const { summary } = state;
  const potm = summary?.playerOfTheMatch ?? null;
  const photo = potm ? ([...state.home.players, ...state.away.players].find((p) => p.id === potm.memberId)?.photo ?? null) : null;

  // batting order; a result typed in without scores still shows both teams
  const innings = summary?.innings ?? [];
  const teams = [
    ...innings.map((i) => ({ id: i.teamId, name: i.team, score: i.score, overs: i.overs })),
    ...[state.home, state.away].filter((t) => !innings.some((i) => i.teamId === t.id)).map((t) => ({ id: t.id, name: t.name, score: null, overs: null })),
  ];
  const kind = [state.format ? formatName(state.format) : null, state.oversPerInnings ? oversName(state.oversPerInnings) : null].filter(Boolean).join(' · ');
  const sides = (summary?.topPerformers ?? [])
    .map((s) => ({
      id: s.teamId,
      team: s.team,
      // "3/14 (2.0)" -> "3/14": the overs don't fit
      lines: [...s.batters, ...s.bowlers.slice(0, 1).map((b) => ({ ...b, text: b.text.split(' ')[0] }))],
    }))
    .filter((s) => s.lines.length > 0);

  const text = (size: number, font: keyof typeof fonts, color: string): TextStyle => ({
    fontFamily: fonts[font],
    fontSize: size * u,
    lineHeight: size * 1.35 * u,
    color,
  });

  return (
    <View style={{ width, backgroundColor: colors.background }} onLayout={photo ? undefined : onReady}>
      <View style={{ backgroundColor: colors.primary, padding: 20 * u }}>
        <View style={styles.between}>
          <T style={text(14, 'bold', '#FFFFFF')}>PitchUp</T>
          <T style={text(12, 'regular', ON_GREEN)}>{kind}</T>
        </View>
        <View style={{ marginTop: 16 * u, gap: 4 * u }}>
          {teams.map((t) => {
            const lost = state.winnerTeamId !== null && state.winnerTeamId !== t.id;
            const color = lost ? ON_GREEN : '#FFFFFF';
            return (
              <View key={t.id} style={[styles.between, { gap: 10 * u, minHeight: 38 * u }]}>
                <T style={[styles.flex, text(18, lost ? 'regular' : 'semibold', color)]}>{t.name}</T>
                {t.score ? <T style={text(27, lost ? 'medium' : 'bold', color)}>{t.score}</T> : null}
                {t.overs ? <T style={text(12, 'regular', ON_GREEN)}>{t.overs} ov</T> : null}
              </View>
            );
          })}
        </View>
        <View style={[styles.center, { marginTop: 14 * u, padding: 10 * u, gap: 8 * u, borderRadius: 10 * u, backgroundColor: '#FFFFFF' }]}>
          <Trophy size={17 * u} color={colors.primary} />
          <T lines={2} style={[styles.shrink, text(15, 'semibold', colors.primary)]}>
            {summary?.result ?? 'Match completed'}
          </T>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20 * u, paddingVertical: 16 * u, gap: 16 * u }}>
        {potm ? (
          <View style={[styles.row, { gap: 12 * u, padding: 12 * u, borderRadius: 10 * u, backgroundColor: colors.accentBg }]}>
            <PlayerPicture player={potm} photo={photo} size={46 * u} onReady={onReady} textStyle={text(16, 'semibold', '#FFFFFF')} />
            <View style={styles.flex}>
              <T style={text(12, 'medium', colors.accentText)}>Player of the match</T>
              <T style={text(16, 'semibold', colors.textDark)}>{potm.name}</T>
              <T style={text(13, 'regular', colors.text)}>{potm.reason}</T>
            </View>
          </View>
        ) : null}

        {sides.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 20 * u }}>
            {sides.map((s) => (
              <View key={s.id} style={[styles.flex, { gap: 4 * u }]}>
                <T style={text(13, 'semibold', colors.primary)}>{s.team}</T>
                {s.lines.map((l, i) => (
                  <View key={`${l.memberId}-${i}`} style={[styles.between, { gap: 6 * u }]}>
                    <T style={[styles.flex, text(13, 'regular', colors.text)]}>{l.name}</T>
                    <T style={text(13, 'semibold', colors.textDark)}>{l.text}</T>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.between, { gap: 10 * u }]}>
          <T style={[styles.flex, text(12, 'regular', colors.textMuted)]}>{[state.ground, state.city].filter(Boolean).join(', ')}</T>
          <T style={text(12, 'regular', colors.textMuted)}>{formatDate(state.matchDateTime)}</T>
        </View>
      </View>
    </View>
  );
}

/** Text that ignores the phone's text size setting, so the picture is the same everywhere. */
function T({ style, lines = 1, children }: { style: React.ComponentProps<typeof Text>['style']; lines?: number; children: React.ReactNode }) {
  return (
    <Text style={style} numberOfLines={lines} allowFontScaling={false}>
      {children}
    </Text>
  );
}

function PlayerPicture({ player, photo, size, onReady, textStyle }: { player: Potm; photo: string | null; size: number; onReady: () => void; textStyle: TextStyle }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: colors.accentText }]}>
      <T style={textStyle}>{initialsOf(player.name)}</T>
      {photo && !failed ? (
        // React Native's own Image: expo-image may use pictures Android can't capture
        <Image
          source={{ uri: photoUrl(photo) }}
          style={StyleSheet.absoluteFill}
          fadeDuration={0}
          onLoad={onReady}
          onError={() => {
            setFailed(true);
            onReady();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
});
