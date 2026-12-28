import React from 'react';
import { Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, SectionHeader } from '../ui';
import { colors } from '../../theme';
import type { RecommendedItem } from '../../data/hooks';
import type { MatchRequestItem } from '../../data/mappers';
import { MatchRequestCard } from './MatchRequestCard';

interface Props {
  items: RecommendedItem[];
  onChallenge: (item: MatchRequestItem) => void;
}

// "Recommended for you" on Home (6.3). Renders nothing when there is nothing
// to recommend, so Home doesn't need its own empty-state logic for it.
export function RecommendedSection({ items, onChallenge }: Props) {
  if (items.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title="Recommended for you"
        right={
          <View style={styles.meta}>
            <Sparkles size={14} color={colors.primaryMuted} />
            <AppText variant="captionMedium" color={colors.primaryMuted}>
              Best fit for your team
            </AppText>
          </View>
        }
      />
      {items.map(({ item, reasons }) => (
        <MatchRequestCard
          key={item.id}
          item={item}
          isOwnTeam={false}
          reasons={reasons}
          onChallenge={() => onChallenge(item)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
