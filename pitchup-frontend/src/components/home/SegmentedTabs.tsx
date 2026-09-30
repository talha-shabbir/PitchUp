import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, radius, shadow } from '../../theme';

export type HomeTab = 'matches' | 'team' | 'challenges';

interface SegmentedTabsProps {
  activeTab: HomeTab;
  onTabChange: (tab: HomeTab) => void;
  matchesCount: number;
  challengesCount: number;
}

export const SegmentedTabs: React.FC<SegmentedTabsProps> = ({
  activeTab,
  onTabChange,
  matchesCount,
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
          Open Matches ({matchesCount})
        </Text>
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
          Challenges ({challengesCount})
        </Text>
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
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: radius.default - 6,
  },
  segmentBtnActive: {
    backgroundColor: '#FFF',
    ...shadow.default,
  },
  segmentBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  segmentBtnTextActive: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
});
