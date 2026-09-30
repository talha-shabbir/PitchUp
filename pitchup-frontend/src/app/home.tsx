import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius, typography } from '../theme';
import { PREFERRED_FORMATS } from '../constants/formats';

// Modular Components
import { HomeHeader } from '../components/home/HomeHeader';
import { CaptainHero } from '../components/home/CaptainHero';
import { StatsGrid } from '../components/home/StatsGrid';
import { SegmentedTabs, HomeTab } from '../components/home/SegmentedTabs';
import { MatchCard, MatchRequestItem } from '../components/home/MatchCard';
import { SquadView } from '../components/home/SquadView';
import { ChallengesView } from '../components/home/ChallengesView';
import { HostMatchModal } from '../components/home/HostMatchModal';

const INITIAL_MATCH_REQUESTS: MatchRequestItem[] = [
  {
    id: 'mr-1',
    teamName: 'Lahore Strikers CC',
    captainName: 'Babar A.',
    city: 'Lahore',
    ground: 'Model Town Cricket Ground',
    format: 'T20',
    skillLevel: 'ADVANCED',
    dateTime: 'Sun, Oct 5 • 3:30 PM',
    overs: 20,
    pitchType: 'Turf Pitch',
    status: 'OPEN',
  },
  {
    id: 'mr-2',
    teamName: 'Karachi Blasters',
    captainName: 'Shaheen K.',
    city: 'Karachi',
    ground: 'National Stadium Complex Ground B',
    format: 'TAPE_BALL',
    skillLevel: 'INTERMEDIATE',
    dateTime: 'Sat, Oct 4 • 8:00 PM (Night)',
    overs: 10,
    pitchType: 'Concrete / Tape Ball',
    status: 'OPEN',
  },
  {
    id: 'mr-3',
    teamName: 'Islamabad Wolves',
    captainName: 'Shadab R.',
    city: 'Islamabad',
    ground: 'F-9 Park Cricket Arena',
    format: 'T20',
    skillLevel: 'PROFESSIONAL',
    dateTime: 'Sun, Oct 12 • 9:00 AM',
    overs: 20,
    pitchType: 'Turf Pitch',
    status: 'OPEN',
  },
  {
    id: 'mr-4',
    teamName: 'Rawalpindi Kings',
    captainName: 'Haris R.',
    city: 'Rawalpindi',
    ground: 'Ayub Park Ground',
    format: 'TAPE_BALL',
    skillLevel: 'BEGINNER',
    dateTime: 'Fri, Oct 10 • 4:00 PM',
    overs: 12,
    pitchType: 'Tape Ball Pitch',
    status: 'OPEN',
  },
];

const FORMAT_FILTERS = ['All', ...PREFERRED_FORMATS];

export default function Home() {
  const insets = useSafeAreaInsets();
  const [selectedFormat, setSelectedFormat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [matchRequests, setMatchRequests] = useState<MatchRequestItem[]>(INITIAL_MATCH_REQUESTS);
  const [activeTab, setActiveTab] = useState<HomeTab>('matches');
  const [showHostModal, setShowHostModal] = useState(false);

  // Challenge Action
  const handleChallenge = (teamName: string) => {
    Alert.alert(
      'Send Challenge ⚔️',
      `Would you like to send an official match challenge to ${teamName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Challenge',
          onPress: () => {
            Alert.alert('Challenge Sent!', `Challenge delivered to ${teamName}'s captain.`);
          },
        },
      ]
    );
  };

  // Host Match Submission
  const handleCreateMatch = (data: { ground: string; city: string; dateTime: string; format: string }) => {
    const newRequest: MatchRequestItem = {
      id: `mr-${Date.now()}`,
      teamName: 'My Squad CC',
      captainName: 'You (Captain)',
      city: data.city,
      ground: data.ground,
      format: data.format,
      skillLevel: 'INTERMEDIATE',
      dateTime: data.dateTime,
      overs: data.format === 'TAPE_BALL' ? 10 : 20,
      pitchType: data.format === 'TAPE_BALL' ? 'Tape Ball' : 'Turf Pitch',
      status: 'OPEN',
    };

    setMatchRequests([newRequest, ...matchRequests]);
    Alert.alert('Match Request Posted! 🏏', 'Captains in your city can now challenge your match.');
  };

  // Filter Match Requests
  const filteredRequests = matchRequests.filter((item) => {
    const matchesFormat = selectedFormat === 'All' || item.format === selectedFormat;
    const matchesSearch =
      item.teamName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.ground.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.city.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFormat && matchesSearch;
  });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Top Header */}
      <HomeHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Banner */}
        <CaptainHero onHostPress={() => setShowHostModal(true)} />

        {/* Quick Stats Grid */}
        <StatsGrid matchesCount={14} wonCount={10} winRate="71%" squadCount={11} />

        {/* Tab Navigation */}
        <SegmentedTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          matchesCount={matchRequests.length}
          challengesCount={1}
        />

        {/* Open Matches Tab */}
        {activeTab === 'matches' && (
          <>
            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Search ground, city, or team..."
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={styles.clearSearch}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Filter Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
              {FORMAT_FILTERS.map((fmt) => {
                const isActive = selectedFormat === fmt;
                return (
                  <TouchableOpacity
                    key={fmt}
                    style={[styles.filterChip, isActive && styles.filterChipActive]}
                    onPress={() => setSelectedFormat(fmt)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                      {fmt === 'All'
                        ? 'All Formats'
                        : fmt === 'TAPE_BALL'
                          ? '🏏 Tape Ball'
                          : fmt === 'T20'
                            ? '⚡ T20 Leather'
                            : '🏆 ODI'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Header */}
            <View style={styles.feedHeader}>
              <Text style={styles.feedTitle}>Available Opponents</Text>
              <Text style={styles.feedCount}>{filteredRequests.length} Open Pitches</Text>
            </View>

            {/* List */}
            {filteredRequests.map((item) => (
              <MatchCard key={item.id} item={item} onChallenge={handleChallenge} />
            ))}

            {filteredRequests.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🏏</Text>
                <Text style={styles.emptyTitle}>No Matches Found</Text>
                <Text style={styles.emptySub}>
                  No open match requests match your search. Be the first to host one!
                </Text>
                <TouchableOpacity style={styles.emptyBtn} onPress={() => setShowHostModal(true)}>
                  <Text style={styles.emptyBtnText}>+ Host a Match</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* Squad Tab */}
        {/* Empty placeholder for now */}
        {activeTab === 'team' && (
          <SquadView teamName="" division="" members={[]} />
        )}

        {/* Challenges Tab */}
        {activeTab === 'challenges' && (
          <ChallengesView
            challenges={[]}  // placeholder until Step 6 wires real data
            onAccept={(id) => { }}
            onDecline={(id) => { }}
          />
        )}
      </ScrollView>

      {/* Host Match Modal Popup */}
      <HostMatchModal
        visible={showHostModal}
        onClose={() => setShowHostModal(false)}
        onSubmit={handleCreateMatch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.screenBg,
  },
  scrollContent: {
    padding: spacing.sm,
    paddingBottom: spacing.xl,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.default,
    paddingHorizontal: spacing.sm,
    height: 48,
    marginBottom: spacing.xs + 4,
  },
  searchIcon: {
    fontSize: 15,
    marginRight: spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textDark,
  },
  clearSearch: {
    fontSize: 16,
    color: colors.textMuted,
    paddingHorizontal: 4,
  },
  filterScroll: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingBottom: spacing.xs + 4,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textDark,
  },
  filterChipTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.xs + 4,
  },
  feedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textDark,
  },
  feedCount: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    backgroundColor: colors.background,
    borderRadius: radius.default,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  emptyIcon: {
    fontSize: 44,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textDark,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  emptyBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  emptyBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
  },
});