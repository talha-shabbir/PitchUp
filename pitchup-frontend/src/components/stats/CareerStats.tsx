import { BarChart3 } from 'lucide-react-native';
import { EmptyState, SectionHeader } from '../ui';
import { BattingStatsCard, BowlingStatsCard } from './CareerStatsCards';
import { RecentForm } from './RecentForm';
import type { PlayerStats } from '../../api/stats';

/** Career batting, bowling and recent form — shared by the profile and player screens. */
export function CareerStats({ stats, emptyMessage }: { stats: PlayerStats; emptyMessage: string }) {
  if (stats.matches === 0) {
    return (
      <>
        <SectionHeader title="Career stats" />
        <EmptyState icon={BarChart3} title="No stats yet" message={emptyMessage} />
      </>
    );
  }

  return (
    <>
      <SectionHeader title="Career stats" meta={`${stats.matches} ${stats.matches === 1 ? 'match' : 'matches'}`} />
      {/* only show a card for what the player has actually done */}
      {stats.batting.innings > 0 ? <BattingStatsCard stats={stats.batting} /> : null}
      {stats.bowling.innings > 0 ? <BowlingStatsCard stats={stats.bowling} /> : null}

      <SectionHeader title="Recent form" meta={`Last ${stats.recentForm.length}`} />
      <RecentForm entries={stats.recentForm} />
    </>
  );
}
