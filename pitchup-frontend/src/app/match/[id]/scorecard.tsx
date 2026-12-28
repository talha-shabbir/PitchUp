import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ClipboardList, Radio, Share2 } from 'lucide-react-native';
import { AppText, Button, EmptyState, Screen, ScreenHeader, SectionHeader, useToast } from '../../../components/ui';
import { PlayerOfTheMatch, ResultBanner, TopPerformers } from '../../../components/scorecard';
import { Scorecard } from '../../../components/scoring/Scorecard';
import { getScoring, type ScoringState } from '../../../api/scoring';
import { formatDate, formatName } from '../../../lib/format';
import { colors, spacing } from '../../../theme';

/** Post-match scorecard (6.8): result, player of the match, top performers, full cards, share. */
export default function ScorecardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [state, setState] = useState<ScoringState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // a finished match doesn't change (apart from the 1-hour undo window),
  // so no polling here: load on focus and on pull-to-refresh
  const load = useCallback(async () => {
    try {
      setState(await getScoring(id));
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Could not load the scorecard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const share = async () => {
    if (!state?.shareText) return;
    try {
      await Share.share({ message: state.shareText });
    } catch (err: any) {
      toast.error('Could not share', err.message);
    }
  };

  const summary = state?.summary;
  const shareButton = summary ? (
    <Pressable onPress={share} hitSlop={10} style={styles.headerShare} accessibilityLabel="Share scorecard">
      <Share2 size={20} color={colors.textDark} />
    </Pressable>
  ) : null;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <ScreenHeader title={state?.result ? 'Result' : 'Scorecard'} back right={shareButton} />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : !state ? (
        <EmptyState icon={ClipboardList} title="Scorecard unavailable" message={error ?? 'This match could not be loaded.'} />
      ) : !summary ? (
        // match not finished yet: send the user to the live screen instead
        <EmptyState
          icon={Radio}
          title="Match not finished yet"
          message="The full scorecard appears here once the match is completed."
          actionLabel="Open match"
          onAction={() => router.replace({ pathname: '/match/[id]', params: { id } })}
        />
      ) : (
        <>
          <ResultBanner
            summary={summary}
            winnerTeamId={state.winnerTeamId}
            subtitle={[state.ground, state.city, formatDate(state.matchDateTime), state.format ? formatName(state.format) : null, state.oversPerInnings ? `${state.oversPerInnings} overs` : null]
              .filter(Boolean)
              .join(' · ')}
          />

          {summary.playerOfTheMatch ? (
            <View style={styles.block}>
              <PlayerOfTheMatch player={summary.playerOfTheMatch} />
            </View>
          ) : null}

          {state.result ? (
            <AppText variant="caption" color={colors.textMuted} align="center" style={styles.block}>
              Entered by the captains, no scorecard. Player stats are not changed.
            </AppText>
          ) : (
            <>
              <SectionHeader title="Top performers" />
              <TopPerformers sides={summary.topPerformers} />

              <SectionHeader title="Full scorecard" />
              <Scorecard state={state} />
            </>
          )}

          <Button title={state.result ? 'Share result' : 'Share scorecard'} icon={Share2} variant="secondary" onPress={share} style={styles.shareButton} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.xl },
  headerShare: { padding: 6 },
  block: { marginTop: spacing.sm },
  shareButton: { marginTop: spacing.md },
});
