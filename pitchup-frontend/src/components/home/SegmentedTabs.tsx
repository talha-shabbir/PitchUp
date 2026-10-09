import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, radius, shadow } from '../../theme';

export type HomeTab = 'matches' | 'my-matches' | 'team' | 'challenges';

interface SegmentedTabsProps {
  activeTab: HomeTab;
  onTabChange: (tab: HomeTab) => void;
  matchesCount: number;
  myMatchesCount: number;
  challengesCount: number;
}

export const SegmentedTabs: React.FC<SegmentedTabsProps> = ({
  activeTab,
  onTabChange,
  matchesCount,
  myMatchesCount,
  challengesCount,
}) => {
  return (
    <View style={styles.segmentedTabs}>
      <TouchableOpacity
        style={[styles.segmentBtn, activeTab === 'matches' && styles.segmentBtnActive]}
        onPress={() => onTabChange('matches')}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.segmentBtnText,
            activeTab === 'matches' && styles.segmentBtnTextActive,
          ]}
        >
          Open Matches
        </Text>
        <Text style={styles.countBadge}>{matchesCount}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.segmentBtn, activeTab === 'my-matches' && styles.segmentBtnActive]}
        onPress={() => onTabChange('my-matches')}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.segmentBtnText,
            activeTab === 'my-matches' && styles.segmentBtnTextActive,
          ]}
        >
          My Matches
        </Text>
        <Text style={styles.countBadge}>{myMatchesCount}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.segmentBtn, activeTab === 'team' && styles.segmentBtnActive]}
        onPress={() => onTabChange('team')}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.segmentBtnText,
            activeTab === 'team' && styles.segmentBtnTextActive,
          ]}
        >
          My Squad
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.segmentBtn, activeTab === 'challenges' && styles.segmentBtnActive]}
        onPress={() => onTabChange('challenges')}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.segmentBtnText,
            activeTab === 'challenges' && styles.segmentBtnTextActive,
          ]}
        >
          Challenges
        </Text>
        <Text style={styles.countBadge}>{challengesCount}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  segmentedTabs: {
    flexDirection: 'row',
    backgroundColor: colors.tabTrackBg,
    borderRadius: radius.default - 4,
    padding: 3,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    paddingHorizontal: 3,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: radius.default - 6,
    gap: 3,
  },
  segmentBtnActive: {
    backgroundColor: '#FFF',
    ...shadow.default,
  },
  segmentBtnText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
  },
  segmentBtnTextActive: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  countBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: colors.primaryLight,
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 18,
    textAlign: 'center',
    overflow: 'hidden',
  },
});
