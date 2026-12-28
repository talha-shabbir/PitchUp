import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Plus, Search, UserSearch, Users, X } from 'lucide-react-native';
import { AppText, Card, Chip, EmptyState, Input, Screen, SectionHeader, SkeletonCards, useConfirm, useToast } from '../../components/ui';
import { MatchRequestCard } from '../../components/match/MatchRequestCard';
import { DateFilterChip } from '../../components/match/DateFilterChip';
import { HostMatchSheet, type HostMatchData } from '../../components/match/HostMatchSheet';
import { RecommendedSection } from '../../components/match/RecommendedSection';
import { usePhone } from '../../components/contact/PhoneProvider';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import { createMatchRequest, getMatchRequests } from '../../api/matchRequest';
import { sendChallenge } from '../../api/challenge';
import { useIncomingChallenges, useMyMatches, useMyTeam, usePlayerPosts, useRecommendations, useTeamsPlayingIn } from '../../data/hooks';
import { toHomePlace, toMatchRequestItem, toRequestData, type MatchRequestItem } from '../../data/mappers';
import { formatSoon } from '../../lib/format';
import { placeName } from '../../lib/location';
import { playersWanted } from '../../lib/needPlayers';
import { isActiveStatus } from '../../constants/matchStatus';
import { PREFERRED_FORMATS, formatLabels } from '../../constants/formats';
import { colors, radius, shadow, spacing } from '../../theme';

const MAX_RECOMMENDED = 3;

export default function Home() {
  const toast = useToast();
  const confirm = useConfirm();
  const { askForPhone, withPhone } = usePhone();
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

  const filtering = !!query.trim() || format !== 'ALL' || !!date;
  const recommended = useMemo(() => recommendations.data.slice(0, MAX_RECOMMENDED), [recommendations.data]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      // already shown above; a search still finds them
      if (!filtering && recommended.some((x) => x.item.id === r.id)) return false;
      const formatOk = format === 'ALL' || r.format === format;
      const queryOk =
        !q || r.teamName.toLowerCase().includes(q) || placeName(r.place).toLowerCase().includes(q);
      return formatOk && queryOk;
    });
  }, [requests, query, format, filtering, recommended]);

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
  const home = toHomePlace(myTeam);
  // soonest match first
  const short = posts.data.filter((p) => p.open);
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
      if (!(await withPhone(() => sendChallenge(item.id, myTeam.id)))) return;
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

  // asked before the form, so nobody fills it in and then can't publish
  const openHost = async () => {
    if (!myTeam.captain?.phone) {
      if (!(await askForPhone())) return;
      team.reload();
    }
    setHostOpen(true);
  };

  const handleHost = async (data: HostMatchData) => {
    if (!myTeam) return false;
    setPosting(true);
    try {
      await createMatchRequest(myTeam.id, toRequestData(data));
      toast.success('Match request published', 'See it in Matches, under Challenges.');
      return true;
    } catch (err: any) {
      toast.error('Could not publish', err.message);
      return false;
    } finally {
      setPosting(false);
    }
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

        <View style={styles.hero}>
          <AppText variant="heading" color="#FFFFFF">
            {hero.title}
          </AppText>
          <AppText variant="caption" color="rgba(255,255,255,0.82)" style={styles.heroText}>
            {hero.text}
          </AppText>
          {myTeam ? (
            <HeroButton icon={Plus} label="Host a match" onPress={openHost} />
          ) : playerTeam ? (
            <HeroButton icon={Users} label="View team" onPress={() => router.push('/team')} />
          ) : teamsKnown ? (
            <HeroButton icon={Users} label="Create team" onPress={() => router.push('/create-team')} />
          ) : null}
        </View>

        <View style={styles.stats}>
          <Stat value={played} label="Played" onPress={() => openMatches('played')} />
          <Stat value={upcoming} label="Upcoming" onPress={() => openMatches('upcoming')} />
          <Stat value={challenges.data.length} label="Challenges" onPress={() => openMatches('challenges')} />
        </View>

        {posts.data.length > 0 ? (
          <Card onPress={() => router.push('/need-players')} style={styles.need}>
            <UserSearch size={20} color={colors.accentText} />
            <View style={styles.flex}>
              <AppText variant="subheading" numberOfLines={2}>
                {short.length === 0
                  ? 'Your offers to play'
                  : short.length === 1
                    ? `${short[0].team.name} needs ${playersWanted(short[0])}`
                    : `${short.length} teams need players`}
              </AppText>
              {short.length > 0 ? (
                <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
                  {short.length === 1 ? `${formatSoon(short[0].matchDateTime)} · ${short[0].ground}` : `First match: ${formatSoon(short[0].matchDateTime)}`}
                </AppText>
              ) : null}
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Card>
        ) : null}

        <RecommendedSection items={recommended} onChallenge={handleChallenge} />

        <SectionHeader title={!filtering && recommended.length > 0 ? 'More open matches' : 'Open matches'} meta={`${visible.length} available`} />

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
        ) : visible.length === 0 && !filtering && recommended.length > 0 ? (
          <AppText variant="caption" color={colors.textMuted} align="center" style={styles.noMore}>
            No other open matches right now.
          </AppText>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No open matches"
            message={filtering ? 'Try a different search or filter.' : 'No other team is looking for a match right now.'}
            actionLabel={myTeam ? 'Host a match' : undefined}
            onAction={myTeam ? openHost : undefined}
          />
        ) : (
          visible.map((item) => (
            <MatchRequestCard key={item.id} item={item} onChallenge={() => handleChallenge(item)} />
          ))
        )}
      </Screen>

      <HostMatchSheet
        key={JSON.stringify(home)} // start again when the team's home ground changes
        home={home}
        visible={hostOpen}
        submitting={posting}
        onClose={() => setHostOpen(false)}
        onSubmit={handleHost}
      />
    </>
  );
}

function HeroButton({ icon: Icon, label, onPress }: { icon: typeof Plus; label: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <Icon size={18} color={colors.primary} />
      <AppText variant="button" color={colors.primary}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}
    >
      <AppText variant="heading">{value}</AppText>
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
    padding: spacing.sm,
    ...shadow.raised,
  },
  heroText: { marginTop: 2 },
  heroBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  stats: { flexDirection: 'row', gap: spacing.xs + 2, marginTop: spacing.sm - 4 },
  stat: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.default,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    paddingVertical: 10,
  },
  need: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm - 4 },
  noMore: { marginVertical: spacing.sm },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  filterRow: { flexGrow: 0 },
  filters: { gap: 8, paddingBottom: spacing.sm, alignItems: 'center' },
});
