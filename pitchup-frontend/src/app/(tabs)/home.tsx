import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Plus, Search, UserSearch, Users, X, CalendarCheck, Swords, Trophy } from 'lucide-react-native';
import { AppText, Card, Chip, EmptyState, Input, Screen, SectionHeader, SkeletonCards, useConfirm, useToast } from '../../components/ui';
import { MatchRequestCard } from '../../components/match/MatchRequestCard';
import { DateFilterChip } from '../../components/match/DateFilterChip';
import { HostMatchSheet, type HostMatchData } from '../../components/match/HostMatchSheet';
import { RecommendedSection } from '../../components/match/RecommendedSection';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import { cancelMatchRequest, createMatchRequest, getMatchRequests, updateMatchRequest } from '../../api/matchRequest';
import { sendChallenge } from '../../api/challenge';
import { useIncomingChallenges, useMyMatches, useMyTeam, usePlayerPosts, useRecommendations, useTeamsPlayingIn } from '../../data/hooks';
import { toMatchRequestItem, type MatchRequestItem } from '../../data/mappers';
import { placeName, type Place } from '../../lib/location';
import { isActiveStatus } from '../../constants/matchStatus';
import { PREFERRED_FORMATS, formatLabels, type PreferredFormat } from '../../constants/formats';
import { colors, radius, shadow, spacing } from '../../theme';

export default function Home() {
  const toast = useToast();
  const confirm = useConfirm();
  const team = useMyTeam();
  const playingIn = useTeamsPlayingIn();
  const matches = useMyMatches();
  const challenges = useIncomingChallenges();
  const recommendations = useRecommendations();
  const posts = usePlayerPosts();

  const [requests, setRequests] = useState<MatchRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState<string>('ALL');
  const [date, setDate] = useState<Date | null>(null);
  const [hostOpen, setHostOpen] = useState(false);
  const [editing, setEditing] = useState<MatchRequestItem | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [posting, setPosting] = useState(false);

  const loadRequests = useCallback(async () => {
    try {
      const raw = await getMatchRequests(date);
      setRequests(raw.map(toMatchRequestItem));
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load match requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [date]);

  useFocusEffect(
    useCallback(() => {
      void loadRequests();
    }, [loadRequests]),
  );

  const refresh = () => {
    setRefreshing(true);
    void loadRequests();
    team.reload();
    playingIn.reload();
    matches.reload();
    challenges.reload();
    recommendations.reload();
    posts.reload();
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      const formatOk = format === 'ALL' || r.format === format;
      const queryOk =
        !q || r.teamName.toLowerCase().includes(q) || placeName(r.place).toLowerCase().includes(q);
      return formatOk && queryOk;
    });
  }, [requests, query, format]);

  const myTeam = team.data;
  // the team they play in, for someone who captains none
  const playerTeam = myTeam ? null : (playingIn.data[0] ?? null);
  const otherTeams = playingIn.data.length - 1;
  // until both have loaded we can't say "build your team" to anyone
  const teamsKnown = !team.loading && !playingIn.loading && !team.error && !playingIn.error;
  const hero = myTeam
    ? { title: 'Ready for your next match?', text: 'Post an open match request or challenge a team below.' }
    : playerTeam
      ? {
          title: `You play for ${playerTeam.name}${otherTeams > 0 ? ` and ${otherTeams} more` : ''}`,
          text: 'Your captain arranges the matches. See your squad and record here.',
        }
      : teamsKnown
        ? { title: 'Build your team', text: 'Create a team to host matches and challenge other sides.' }
        : { title: 'Welcome to PitchUp', text: 'Find opponents and play local cricket.' };
  const home: Place = {
    ground: myTeam?.homeGround ?? '',
    city: myTeam?.city ?? '',
    area: myTeam?.homeArea ?? '',
    mapsLink: myTeam?.homeMapsLink ?? '',
  };
  const short = posts.data.filter((p) => p.open).length;
  const played = matches.data.filter((m) => m.status === 'COMPLETED').length;
  const upcoming = matches.data.filter((m) => isActiveStatus(m.status) && !m.needsResult).length;

  const openMatches = (filter: 'upcoming' | 'played' | 'challenges') => router.push({ pathname: '/matches', params: { filter } });

  const handleChallenge = async (item: MatchRequestItem) => {
    if (!myTeam && playerTeam) {
      toast.error('Only captains can challenge', `Ask ${playerTeam.name}'s captain to send this challenge.`);
      return;
    }
    if (!myTeam) {
      toast.error('Create a team first', 'You need a team before you can challenge others.');
      return;
    }
    const yes = await confirm({
      title: 'Send challenge?',
      message: `Challenge ${item.teamName} to a match at ${placeName(item.place)}.`,
      confirmLabel: 'Send',
    });
    if (!yes) return;
    try {
      await sendChallenge(item.id, myTeam.id);
      // mark the card right away so the button can't be pressed again
      setRequests((prev) => prev.map((r) => (r.id === item.id ? { ...r, myChallengeStatus: 'PENDING' } : r)));
      // a challenged request is no longer recommended
      recommendations.reload();
      toast.success('Challenge sent', `${item.teamName}'s captain will be notified.`);
    } catch (err: any) {
      toast.error('Could not send challenge', err.message);
      void loadRequests();
    }
  };

  // publishes a new request, or saves changes to one of mine
  const handleHost = async (data: HostMatchData, requestId?: string) => {
    if (!myTeam) return false;
    setPosting(true);
    try {
      const request = {
        ground: data.place.ground,
        area: data.place.area,
        city: data.place.city,
        mapsLink: data.place.mapsLink || undefined,
        matchDateTime: data.matchDateTime,
        preferredFormat: data.format,
        skillLevel: data.opponentLevel,
      };
      if (requestId) {
        await updateMatchRequest(requestId, request);
        toast.success('Match request changed');
      } else {
        await createMatchRequest(myTeam.id, request);
        toast.success('Match request published', 'Teams can now challenge you.');
      }
      void loadRequests();
      return true;
    } catch (err: any) {
      toast.error(requestId ? 'Could not save' : 'Could not publish', err.message);
      return false;
    } finally {
      setPosting(false);
    }
  };

  const cancelRequest = async (item: MatchRequestItem) => {
    const yes = await confirm({
      title: 'Cancel this match request?',
      message: 'It is taken off the list, and teams that challenged it are told.',
      confirmLabel: 'Cancel request',
      cancelLabel: 'Keep it',
      danger: true,
    });
    if (!yes) return;
    try {
      await cancelMatchRequest(item.id);
      toast.show('Match request cancelled');
      challenges.reload();
    } catch (err: any) {
      toast.error('Could not cancel', err.message);
    }
    void loadRequests();
  };

  return (
    <>
      <Screen inTabs refreshing={refreshing} onRefresh={refresh}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <AppText variant="heading" color="#FFFFFF">
                P
              </AppText>
            </View>
            <View>
              <AppText variant="overline" color={colors.textMuted}>
                PitchUp
              </AppText>
              <AppText variant="title" numberOfLines={1}>
                {myTeam?.name ?? playerTeam?.name ?? 'Welcome'}
              </AppText>
            </View>
          </View>
          <NotificationBell />
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Trophy size={20} color="#FFFFFF" />
          </View>
          <AppText variant="title" color="#FFFFFF">
            {hero.title}
          </AppText>
          <AppText variant="body" color="rgba(255,255,255,0.82)" style={styles.heroText}>
            {hero.text}
          </AppText>
          {myTeam ? (
            <Pressable style={styles.heroBtn} onPress={() => setHostOpen(true)} accessibilityRole="button">
              <Plus size={18} color={colors.primary} />
              <AppText variant="button" color={colors.primary}>
                Host a match
              </AppText>
            </Pressable>
          ) : playerTeam ? (
            <Pressable style={styles.heroBtn} onPress={() => router.push('/team')} accessibilityRole="button">
              <Users size={18} color={colors.primary} />
              <AppText variant="button" color={colors.primary}>
                View team
              </AppText>
            </Pressable>
          ) : teamsKnown ? (
            <Pressable style={styles.heroBtn} onPress={() => router.push('/create-team')} accessibilityRole="button">
              <Users size={18} color={colors.primary} />
              <AppText variant="button" color={colors.primary}>
                Create team
              </AppText>
            </Pressable>
          ) : null}
        </View>

        {/* Stats */}
        <View style={styles.stats}>
          <Stat icon={Trophy} value={played} label="Played" onPress={() => openMatches('played')} />
          <Stat icon={CalendarCheck} value={upcoming} label="Upcoming" onPress={() => openMatches('upcoming')} />
          <Stat icon={Swords} value={challenges.data.length} label="Challenges" onPress={() => openMatches('challenges')} />
        </View>

        {posts.data.length > 0 ? (
          <Card onPress={() => router.push('/need-players')} style={styles.need}>
            <UserSearch size={20} color={colors.accentText} />
            <AppText variant="subheading" style={styles.flex}>
              {short === 0 ? 'Your offers to play' : short === 1 ? '1 team needs players' : `${short} teams need players`}
            </AppText>
            <ChevronRight size={18} color={colors.textMuted} />
          </Card>
        ) : null}

        <RecommendedSection items={recommendations.data} onChallenge={handleChallenge} />

        <SectionHeader title="Open matches" meta={`${visible.length} available`} />

        <Input
          icon={Search}
          placeholder="Search team, ground or city"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          right={
            query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                <X size={16} color={colors.textMuted} />
              </Pressable>
            ) : null
          }
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filters}>
          <Chip label="All formats" selected={format === 'ALL'} onPress={() => setFormat('ALL')} />
          {PREFERRED_FORMATS.map((f) => (
            <Chip key={f} label={formatLabels[f]} selected={format === f} onPress={() => setFormat(f)} />
          ))}
          <DateFilterChip value={date} onChange={setDate} />
        </ScrollView>

        {loading ? (
          <SkeletonCards />
        ) : error ? (
          <EmptyState icon={X} title="Couldn't load matches" message={error} actionLabel="Try again" onAction={loadRequests} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No open matches"
            message={query || format !== 'ALL' || date ? 'Try a different search or filter.' : 'Be the first to host a match.'}
            actionLabel={myTeam ? 'Host a match' : undefined}
            onAction={myTeam ? () => setHostOpen(true) : undefined}
          />
        ) : (
          visible.map((item) => (
            <MatchRequestCard
              key={item.id}
              item={item}
              isOwnTeam={myTeam?.id === item.teamId}
              onChallenge={() => handleChallenge(item)}
              onEdit={() => {
                setEditing(item);
                setEditOpen(true);
              }}
              onCancel={() => cancelRequest(item)}
            />
          ))
        )}
      </Screen>

      <HostMatchSheet
        key={JSON.stringify(home)} // start again when the team's home ground changes
        home={home}
        visible={hostOpen}
        submitting={posting}
        onClose={() => setHostOpen(false)}
        onSubmit={(data) => handleHost(data)}
      />
      {editing ? (
        <HostMatchSheet
          key={JSON.stringify(editing)}
          home={home}
          editing={{
            place: editing.place,
            matchDateTime: editing.matchDateTime,
            format: editing.format === 'Any' ? null : (editing.format as PreferredFormat),
            opponentLevel: editing.skillLevel ?? undefined,
          }}
          visible={editOpen}
          submitting={posting}
          onClose={() => setEditOpen(false)}
          onSubmit={(data) => handleHost(data, editing.id)}
        />
      ) : null}
    </>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
  onPress,
}: {
  icon: typeof Trophy;
  value: number;
  label: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.stat, pressed && styles.pressed]}>
      <Icon size={18} color={colors.primary} />
      <AppText variant="stat" style={styles.statValue}>
        {value}
      </AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.md - 4,
    ...shadow.raised,
  },
  heroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm - 4,
  },
  heroText: { marginTop: 6 },
  heroBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  stats: { flexDirection: 'row', gap: spacing.xs + 2, marginTop: spacing.sm },
  stat: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.default,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 2,
  },
  statValue: { marginTop: 8 },
  need: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm - 4 },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  filterRow: { flexGrow: 0 },
  filters: { gap: 8, paddingBottom: spacing.sm, alignItems: 'center' },
});
