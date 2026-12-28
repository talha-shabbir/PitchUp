import { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { AnalysisView } from '../../components/analysis/AnalysisView';
import { createTeamReport, getTeamAnalysis } from '../../api/analysis';

const TEXTS = {
  title: 'Team analysis',
  subtitle: 'Only your team can see this.',
  empty: "Play a few matches that are scored ball by ball, and your team's strengths and weak points appear here.",
  button: 'Analyse our team',
  sent: "The numbers below are sent to Google Gemini, an AI, and Google may use them to improve it. The names of your team and players are not sent.",
};

/** A team's strengths, weak points and tips, for its captain and players. */
export default function TeamAnalysisScreen() {
  const { teamId } = useLocalSearchParams<{ teamId: string }>();
  const load = useCallback(() => getTeamAnalysis(teamId), [teamId]);
  const create = useCallback(() => createTeamReport(teamId), [teamId]);
  return <AnalysisView texts={TEXTS} load={load} create={create} />;
}
