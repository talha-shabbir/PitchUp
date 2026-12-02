import React, { useState, useCallback } from 'react';
import { router, useFocusEffect } from 'expo-router';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, radius } from '../theme';
import { getMatchRequests, createMatchRequest } from '../api/matchRequest';
import { getMyMatches, updateMatchStatus } from '../api/match';
import type { MatchStatus } from '../api/match';
import { STATUS_LABEL, isActiveStatus } from '../constants/matchStatus';
import { skillLabels, type SkillLevel } from '../constants/skills';
import { getMyTeam } from '@/api/team';
import { sendChallenge, getIncomingChallenges, acceptChallenge, rejectChallenge } from '@/api/challenge';

// Modular Components
import { HomeHeader } from '../components/home/HomeHeader';
import { CaptainHero } from '../components/home/CaptainHero';
import { StatsGrid } from '../components/home/StatsGrid';
import { SegmentedTabs, HomeTab } from '../components/home/SegmentedTabs';
import { MatchCard, MatchRequestItem } from '../components/home/MatchCard';
import { ChallengesView, ChallengeItem } from '../components/home/ChallengesView';
import { HostMatchModal } from '../components/home/HostMatchModal';
import { MyMatchesView, MyMatchItem } from '../components/home/MyMatchesView';
import { DateFilterChip } from '../components/home/DateFilterChip';

const FORMAT_FILTERS = ['All', 'TAPE_BALL', 'T20', 'ODI'];

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
  const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${dayName}, ${monthDay} • ${time}`;
}

function mapToMatchRequestItem(raw: any): MatchRequestItem {
  return {
    id: raw.id,
    teamId: raw.teamId,
    teamName: raw.team.name,
    captainName: raw.team.captain.name,
    city: raw.city ?? raw.team.city ?? 'Unknown',
    ground: raw.ground,
    format: raw.preferredFormat ?? 'Any',
    skillLevel: raw.skillLevel ? skillLabels[raw.skillLevel as SkillLevel] : 'Any level',
    dateTime: formatDateTime(raw.matchDateTime),
    status: raw.status,
  };
}

function mapToMyMatchItem(raw: any): MyMatchItem {
  return {
    id: raw.id,
    homeTeamId: raw.matchRequest.team.id,
    homeTeamName: raw.matchRequest.team.name,
    homeCaptainName: raw.matchRequest.team.captain.name,
    homeCaptainEmail: raw.matchRequest.team.captain.email,
    homeCaptainPhone: raw.matchRequest.team.captain.phone ?? null,
    challengingTeamId: raw.challenge.challengingTeam.id,
    challengingTeamName: raw.challenge.challengingTeam.name,
    challengingCaptainName: raw.challenge.challengingTeam.captain.name,
    challengingCaptainEmail: raw.challenge.challengingTeam.captain.email,
    challengingCaptainPhone: raw.challenge.challengingTeam.captain.phone ?? null,
    ground: raw.ground,
    dateTime: formatDateTime(raw.matchDateTime),
    format: raw.format ?? 'Any',
    status: raw.status as MatchStatus,
  };
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const [selectedFormat, setSelectedFormat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [matchRequests, setMatchRequests] = useState<MatchRequestItem[]>([]);
  const [activeTab, setActiveTab] = useState<HomeTab>('matches');
  const [showHostModal, setShowHostModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [myMatches, setMyMatches] = useState<MyMatchItem[]>([]);
  const [myMatchesLoading, setMyMatchesLoading] = useState(true);
  const [myMatchesError, setMyMatchesError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const [myTeam, setMyTeam] = useState<any>(null);
  const [teamLoading, setTeamLoading] = useState(true);

  const loadMatchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const raw = await getMatchRequests(selectedDate);
      setMatchRequests(raw.map(mapToMatchRequestItem));
    } catch (err: any) {
      setError(err.message || 'Failed to load match requests');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  const loadMyTeam = useCallback(async () => {
    setTeamLoading(true);
    try {
      const team = await getMyTeam();
      setMyTeam(team);
    } catch {
      setMyTeam(null);
    } finally {
      setTeamLoading(false);
    }
  }, []);

  const loadMyMatches = useCallback(async () => {
    setMyMatchesLoading(true);
    setMyMatchesError(null);
    try {
      const raw = await getMyMatches();
      setMyMatches(raw.map(mapToMyMatchItem));
    } catch (err: any) {
      setMyMatchesError(err.message || 'Failed to load your matches');
    } finally {
      setMyMatchesLoading(false);
    }
  }, []);

  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);

  function mapToChallengeItem(raw: any): ChallengeItem {
    return {
      id: raw.id,
      challengingTeamName: raw.challengingTeam.name,
      matchGround: raw.matchRequest.ground,
      matchFormat: raw.matchRequest.preferredFormat ?? 'Any',
    };
  }

  const loadChallenges = useCallback(async () => {
    try {
      const raw = await getIncomingChallenges();
      setChallenges(raw.map(mapToChallengeItem));
    } catch {
      setChallenges([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadMatchRequests();
      loadMyTeam();
      loadChallenges();
      loadMyMatches();
    }, [loadMatchRequests, loadMyTeam, loadChallenges, loadMyMatches])
  );

  // Challenge Action — still a placeholder, wired in Step 5
  const handleChallenge = (matchRequestId: string, teamName: string) => {
    if (!myTeam) {
      Alert.alert('No team', 'Create a team first.');
      return;
    }
    Alert.alert(
      'Send Challenge ⚔️',
      `Would you like to send an official match challenge to ${teamName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Challenge',
          onPress: async () => {
            try {
              await sendChallenge(matchRequestId, myTeam.id);
              Alert.alert('Challenge Sent!', `Challenge delivered to ${teamName}'s captain.`);
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to send challenge');
            }
          },
        },
      ]
    );
  };

  const handleAcceptChallenge = async (id: string) => {
    try {
      await acceptChallenge(id);
      Alert.alert('Challenge Accepted! 🏏', 'The other captain now needs to confirm the match. You can track it in My Matches.');
      loadChallenges();
      loadMyMatches();
      loadMatchRequests();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to accept challenge');
    }
  };

  const handleDeclineChallenge = async (id: string) => {
    try {
      await rejectChallenge(id);
      Alert.alert('Challenge Declined', 'The challenge has been declined.');
      loadChallenges();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to decline challenge');
    }
  };

  const handleMatchStatusUpdate = (id: string, status: MatchStatus) => {
    Alert.alert('Update match', `Mark this match as ${STATUS_LABEL[status]}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            await updateMatchStatus(id, status);
            await loadMyMatches();
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to update match status');
          }
        },
      },
    ]);
  };

  // Host Match Submission — still local-only, wired in Step 3
  const handleCreateMatch = async (data: {
    ground: string;
    city: string;
    matchDateTime: string;
    format: string;
    opponentLevel?: SkillLevel;
  }) => {
    if (!myTeam) {
      Alert.alert('No team', 'Create a team first.');
      return;
    }
    try {
      await createMatchRequest(myTeam.id, {
        ground: data.ground,
        city: data.city || undefined,
        matchDateTime: data.matchDateTime,
        preferredFormat: data.format,
        skillLevel: data.opponentLevel,
      });
      Alert.alert('Match Request Posted! 🏏', 'Captains can now challenge your match.');
      loadMatchRequests(); // refresh feed to show the new one
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to post match request');
    }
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

  const playedCount = myMatches.filter((m) => m.status === 'COMPLETED').length;
  const upcomingCount = myMatches.filter((m) => isActiveStatus(m.status)).length;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      <HomeHeader />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <CaptainHero onHostPress={() => setShowHostModal(true)} />

        {!teamLoading && !myTeam && (
          <TouchableOpacity
            style={styles.noTeamBanner}
            onPress={() => router.push('/create-team')}
            activeOpacity={0.85}
          >
            <Text style={styles.noTeamBannerText}>
              Create your team to start hosting and challenging →
            </Text>
          </TouchableOpacity>
        )}
        {!teamLoading && myTeam && (
          <TouchableOpacity
            style={styles.noTeamBanner}
            onPress={() => router.push('/team-management')}
            activeOpacity={0.85}
          >
            <Text style={styles.noTeamBannerText}>Manage {myTeam.name} →</Text>
          </TouchableOpacity>
        )}

        <StatsGrid
          playedCount={playedCount}
          upcomingCount={upcomingCount}
          challengesCount={challenges.length}
        />
        <SegmentedTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          matchesCount={matchRequests.length}
          myMatchesCount={upcomingCount}
          challengesCount={challenges.length}
        />

        {activeTab === 'matches' && (
          <>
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

            <DateFilterChip value={selectedDate} onChange={setSelectedDate} />

            <View style={styles.feedHeader}>
              <Text style={styles.feedTitle}>Available Opponents</Text>
              <Text style={styles.feedCount}>{filteredRequests.length} Open Pitches</Text>
            </View>

            {loading && (
              <View style={styles.centeredState}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            )}

            {!loading && error && (
              <View style={styles.centeredState}>
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={loadMatchRequests}>
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            )}

            {!loading && !error && filteredRequests.map((item) => (
              <MatchCard
                key={item.id}
                item={item}
                isOwnTeam={myTeam?.id === item.teamId}
                onChallenge={() => handleChallenge(item.id, item.teamName)}
              />
            ))
            }

            {!loading && !error && filteredRequests.length === 0 && (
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

        {activeTab === 'my-matches' && (
          <MyMatchesView
            matches={myMatches}
            loading={myMatchesLoading}
            error={myMatchesError}
            myTeamId={myTeam?.id}
            onStatusUpdate={handleMatchStatusUpdate}
          />
        )}

        {activeTab === 'challenges' && (
          <ChallengesView
            challenges={challenges}
            onAccept={handleAcceptChallenge}
            onDecline={handleDeclineChallenge}
          />
        )}
      </ScrollView>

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
  noTeamBanner: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.default,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  noTeamBannerText: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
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
  centeredState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 13,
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