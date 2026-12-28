import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BarChart3, Sparkles } from 'lucide-react-native';
import { AppText, Button, Card, EmptyState, Screen, ScreenHeader, SectionHeader, SkeletonCards, useToast } from '../components/ui';
import { FactsCard } from '../components/analysis/FactsCard';
import { ReportView } from '../components/analysis/ReportView';
import { createMyReport, getMyAnalysis, type Analysis } from '../api/analysis';
import { haptics } from '../lib/haptics';
import { colors, spacing } from '../theme';

/** My strengths, weak points and tips. Private: nobody else can open them. */
export default function AnalysisScreen() {
  const toast = useToast();
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [writing, setWriting] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getMyAnalysis());
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const write = async () => {
    setWriting(true);
    try {
      setData(await createMyReport());
      haptics.success();
    } catch (err: any) {
      toast.error('No report this time', err.message);
      // it may be ready after all, and shows how many are left today
      await load();
    } finally {
      setWriting(false);
    }
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <ScreenHeader back title="My game" subtitle="Only you can see this." />
      {data ? (
        <>
          {data.report ? <ReportView report={data.report} /> : null}
          <NextReport data={data} writing={writing} onWrite={write} />
          {data.matchesNeeded === 0 ? (
            <>
              <SectionHeader title="The numbers" meta={`Last ${data.matches} matches`} />
              <FactsCard title="Batting" facts={data.facts.filter((f) => f.area === 'batting')} />
              <FactsCard title="Bowling" facts={data.facts.filter((f) => f.area === 'bowling')} />
            </>
          ) : null}
        </>
      ) : error ? (
        <EmptyState icon={BarChart3} title="Couldn't load your analysis" message={error} actionLabel="Try again" onAction={load} />
      ) : (
        <SkeletonCards />
      )}
    </Screen>
  );
}

/** What it takes to get a (new) report: more matches, a tap, or patience. */
function NextReport({ data, writing, onWrite }: { data: Analysis; writing: boolean; onWrite: () => void }) {
  if (data.matchesNeeded > 0) {
    const n = data.matchesNeeded;
    return (
      <EmptyState
        icon={BarChart3}
        title={`${n} more ${n === 1 ? 'match' : 'matches'} to go`}
        message="Play a few matches that are scored ball by ball, and your strengths and weak points appear here."
      />
    );
  }
  if (data.report?.upToDate) {
    return (
      <AppText variant="caption" color={colors.textMuted} align="center" style={styles.note}>
        You can make a new report after your next scored match.
      </AppText>
    );
  }
  if (!data.aiAvailable) {
    return (
      <Card style={styles.card}>
        <AppText variant="caption" color={colors.textMuted}>
          The AI coach is not available right now. Your numbers are below.
        </AppText>
      </Card>
    );
  }
  const none = data.reportsLeftToday === 0;
  return (
    <Card style={styles.card}>
      <AppText variant="subheading">{data.report ? 'Your matches have changed' : 'Let the AI coach read your numbers'}</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {none
          ? 'You have made all your reports for today. Try again tomorrow.'
          : 'The numbers below and your playing role are sent to Google Gemini, an AI, and Google may use them to improve it. Your name and contact details are not sent. AI can make mistakes.'}
      </AppText>
      <Button title={data.report ? 'Make a new report' : 'Analyse my game'} icon={Sparkles} onPress={onWrite} loading={writing} disabled={none} style={styles.button} />
      {writing ? (
        <AppText variant="caption" color={colors.textMuted} align="center">
          Writing your report. This can take up to a minute.
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, marginTop: spacing.sm },
  button: { marginTop: 6 },
  note: { marginTop: spacing.sm },
});
