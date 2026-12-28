import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BarChart3, Sparkles } from 'lucide-react-native';
import { AppText, Button, Card, EmptyState, Screen, ScreenHeader, SectionHeader, SkeletonCards, useToast } from '../ui';
import { FactsCard } from './FactsCard';
import { ReportView } from './ReportView';
import type { Analysis } from '../../api/analysis';
import { haptics } from '../../lib/haptics';
import { colors, spacing } from '../../theme';

interface Texts {
  title: string;
  /** who can see it */
  subtitle: string;
  /** shown until there are enough matches */
  empty: string;
  button: string;
  /** what is sent to the AI, and what isn't */
  sent: string;
}

interface Props {
  texts: Texts;
  /** keep these two the same between renders (useCallback or outside the component) */
  load: () => Promise<Analysis>;
  create: () => Promise<Analysis>;
}

/** The numbers and the AI report about a player or a team. */
export function AnalysisView({ texts, load: fetchAnalysis, create }: Props) {
  const toast = useToast();
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [writing, setWriting] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchAnalysis());
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, [fetchAnalysis]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const write = async () => {
    setWriting(true);
    try {
      setData(await create());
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
      <ScreenHeader back title={texts.title} subtitle={texts.subtitle} />
      {data ? (
        <>
          {data.report ? <ReportView report={data.report} /> : null}
          <NextReport data={data} texts={texts} writing={writing} onWrite={write} />
          {data.matchesNeeded === 0 ? (
            <>
              <SectionHeader title="The numbers" meta={`Last ${data.matches} matches`} />
              <FactsCard title="Results" facts={data.facts.filter((f) => f.area === 'results')} />
              <FactsCard title="Batting" facts={data.facts.filter((f) => f.area === 'batting')} />
              <FactsCard title="Bowling" facts={data.facts.filter((f) => f.area === 'bowling')} />
            </>
          ) : null}
        </>
      ) : error ? (
        <EmptyState icon={BarChart3} title="Couldn't load the analysis" message={error} actionLabel="Try again" onAction={load} />
      ) : (
        <SkeletonCards />
      )}
    </Screen>
  );
}

/** What it takes to get a (new) report: more matches, a tap, or patience. */
function NextReport({ data, texts, writing, onWrite }: { data: Analysis; texts: Texts; writing: boolean; onWrite: () => void }) {
  if (data.matchesNeeded > 0) {
    const n = data.matchesNeeded;
    return (
      <EmptyState
        icon={BarChart3}
        title={`${n} more ${n === 1 ? 'match' : 'matches'} to go`}
        message={texts.empty}
      />
    );
  }
  if (data.report?.upToDate) {
    return (
      <AppText variant="caption" color={colors.textMuted} align="center" style={styles.note}>
        {data.canCreate === false ? 'Your captain' : 'You'} can make a new report after the next scored match.
      </AppText>
    );
  }
  if (!data.aiAvailable) {
    return (
      <Card style={styles.card}>
        <AppText variant="caption" color={colors.textMuted}>
          The AI coach is not available right now. The numbers are below.
        </AppText>
      </Card>
    );
  }
  if (data.canCreate === false) {
    return (
      <Card style={styles.card}>
        <AppText variant="caption" color={colors.textMuted}>
          {data.report
            ? 'There are newer matches than this report knows about. Your captain can make a new one.'
            : 'Your captain can ask the AI coach for a report. The numbers are below.'}
        </AppText>
      </Card>
    );
  }
  const none = data.reportsLeftToday === 0;
  return (
    <Card style={styles.card}>
      <AppText variant="subheading">{data.report ? 'There are newer matches' : 'Let the AI coach read the numbers'}</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {none
          ? 'All reports for today are made. Try again tomorrow.'
          : `${texts.sent} AI can make mistakes.`}
      </AppText>
      <Button title={data.report ? 'Make a new report' : texts.button} icon={Sparkles} onPress={onWrite} loading={writing} disabled={none} style={styles.button} />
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
