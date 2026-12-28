import { AnalysisView } from '../components/analysis/AnalysisView';
import { createMyReport, getMyAnalysis } from '../api/analysis';

const TEXTS = {
  title: 'My game',
  subtitle: 'Only you can see this.',
  empty: 'Play a few matches that are scored ball by ball, and your strengths and weak points appear here.',
  button: 'Analyse my game',
  sent: 'The numbers below and your playing role are sent to Google Gemini, an AI, and Google may use them to improve it. Your name and contact details are not sent.',
};

/** My strengths, weak points and tips. Private: nobody else can open them. */
export default function MyAnalysisScreen() {
  return <AnalysisView texts={TEXTS} load={getMyAnalysis} create={createMyReport} />;
}
