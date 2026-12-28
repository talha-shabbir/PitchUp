import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, CircleCheck, Hand, StickyNote, Undo2, UserSearch } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, EmptyState, Screen, ScreenHeader, SkeletonCards, useConfirm, useToast } from '../components/ui';
import { Detail } from '../components/match/MatchRequestCard';
import { PlaceDetail } from '../components/location/PlaceDetail';
import { offerToPlay, withdrawOffer, type OpenPost } from '../api/playerPost';
import { roleLabels } from '../constants/roles';
import { usePlayerPosts } from '../data/hooks';
import { formatDateTime, formatName } from '../lib/format';
import { colors, spacing } from '../theme';

/** Teams that are short of players. Anyone who isn't in the match can offer to play. */
export default function NeedPlayers() {
  const toast = useToast();
  const confirm = useConfirm();
  const posts = usePlayerPosts();
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = async (post: OpenPost, action: () => Promise<unknown>, done: string, detail?: string) => {
    setBusyId(post.id);
    try {
      await action();
      toast.success(done, detail);
    } catch (e: any) {
      toast.error('That did not work', e.message);
    } finally {
      await posts.reload();
      setBusyId(null);
    }
  };

  const offer = async (post: OpenPost) => {
    const yes = await confirm({
      title: `Offer to play for ${post.team.name}?`,
      message: "Their captain will see your profile and phone number. If they say yes, you join the team's squad.",
      confirmLabel: 'Offer to play',
      cancelLabel: 'Not now',
    });
    if (yes) await run(post, () => offerToPlay(post.id), 'Offer sent', `${post.team.name}'s captain will answer you.`);
  };

  return (
    <Screen refreshing={posts.refreshing} onRefresh={posts.refresh}>
      <ScreenHeader back title="Teams need players" subtitle="Offer to play for a team that is short." />
      {posts.loading ? (
        <SkeletonCards />
      ) : posts.error ? (
        <EmptyState icon={UserSearch} title="Couldn't load the teams" message={posts.error} actionLabel="Try again" onAction={posts.reload} />
      ) : posts.data.length === 0 ? (
        <EmptyState icon={UserSearch} title="No team needs players now" message="When a captain is short of players for a match, it shows up here." />
      ) : (
        posts.data.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            busy={busyId === p.id}
            onOffer={() => offer(p)}
            onWithdraw={() => run(p, () => withdrawOffer(p.id), 'Offer taken back')}
          />
        ))
      )}
    </Screen>
  );
}

function PostCard({ post: p, busy, onOffer, onWithdraw }: { post: OpenPost; busy: boolean; onOffer: () => void; onWithdraw: () => void }) {
  const wanted = `${p.spotsLeft} ${p.role ? roleLabels[p.role].toLowerCase() : 'player'}${p.spotsLeft === 1 ? '' : 's'}`;
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Avatar name={p.team.name} />
        <View style={styles.flex}>
          <AppText variant="subheading" numberOfLines={1}>
            {p.team.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
            vs {p.opponent} · {formatName(p.format)}
          </AppText>
        </View>
      </View>
      {p.open ? (
        <View style={styles.wanted}>
          <Badge label={`Needs ${wanted}`} tone="accent" />
        </View>
      ) : null}
      <View style={styles.details}>
        <Detail icon={CalendarDays} text={formatDateTime(p.matchDateTime)} />
        <PlaceDetail place={{ ground: p.ground, city: p.city ?? '', area: p.area ?? '', mapsLink: p.mapsLink ?? '' }} />
        {p.note ? (
          <View style={styles.note}>
            <StickyNote size={15} color={colors.textMuted} />
            <AppText variant="caption" color={colors.text} style={styles.flex}>
              {p.note}
            </AppText>
          </View>
        ) : null}
      </View>
      {p.myOffer === 'ACCEPTED' ? (
        <Button
          title="You're in · Open match"
          icon={CircleCheck}
          size="sm"
          onPress={() => router.push({ pathname: '/match/[id]', params: { id: p.matchId } })}
        />
      ) : p.myOffer === 'REJECTED' ? (
        <Button title="Not needed this time" size="sm" variant="secondary" disabled />
      ) : p.myOffer === 'PENDING' ? (
        <Button title={p.open ? 'Offer sent · Take back' : 'Places filled · Take back'} icon={Undo2} size="sm" variant="outline" loading={busy} onPress={onWithdraw} />
      ) : (
        <Button title="Offer to play" icon={Hand} size="sm" loading={busy} onPress={onOffer} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.sm - 4 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  wanted: { flexDirection: 'row', marginTop: 12 },
  details: { gap: 8, marginVertical: spacing.sm - 2 },
  note: { flexDirection: 'row', gap: 8 },
});
