import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Megaphone, Phone, UserSearch, X } from 'lucide-react-native';
import { AppText, Avatar, Badge, Button, Card, Chip, ChipField, EmptyState, Input, Screen, ScreenHeader, SectionHeader, SkeletonCards, useConfirm, useToast } from '../../../components/ui';
import { answerOffer, askForPlayers, closePost, getMyPost, type MyPost } from '../../../api/playerPost';
import { getScoring, type ScoringState } from '../../../api/scoring';
import { PLAYER_ROLES, roleLabels, type PlayerRole } from '../../../constants/roles';
import { skillLabels, type SkillLevel } from '../../../constants/skills';
import { formatDateTime } from '../../../lib/format';
import { needsPlayersOpen, playersWanted } from '../../../lib/needPlayers';
import { colors, spacing } from '../../../theme';

type Offer = MyPost['offers'][number];

const WHO_SEES = "Players who aren't in this match see it on their Home screen and can offer to play.";

/** A captain who is short of players asks for some and answers who offers. */
export default function FindPlayers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const confirm = useConfirm();
  const [match, setMatch] = useState<ScoringState | null>(null);
  const [post, setPost] = useState<MyPost | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([getScoring(id), getMyPost(id)]);
      setMatch(m);
      setPost(p);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (error || !match || !match.myCaptainTeamId) {
    return (
      <Screen>
        <ScreenHeader back title="Find players" />
        {error ? (
          <EmptyState icon={UserSearch} title="Couldn't load this" message={error} actionLabel="Try again" onAction={load} />
        ) : match ? (
          <EmptyState icon={UserSearch} title="Only for captains" message="Ask your captain if your team is short of players." />
        ) : (
          <SkeletonCards count={2} />
        )}
      </Screen>
    );
  }

  const run = async (key: string, action: () => Promise<unknown>, done: string, detail?: string) => {
    setBusy(key);
    try {
      await action();
      toast.success(done, detail);
    } catch (e: any) {
      toast.error('That did not work', e.message);
    } finally {
      await load();
      setBusy(null);
    }
  };

  const answer = async ({ id: offerId, player }: Offer, accept: boolean) => {
    const yes = await confirm(
      accept
        ? {
            title: `Take ${player.name}?`,
            message: 'They join your squad, so you can pick them in the playing XI and their stats are saved.',
            confirmLabel: 'Take player',
            cancelLabel: 'Not now',
          }
        : { title: `Say no to ${player.name}?`, confirmLabel: 'Say no', cancelLabel: 'Go back', danger: true },
    );
    if (yes) await run(offerId, () => answerOffer(offerId, accept), accept ? `${player.name} joined your squad` : 'Offer declined');
  };

  const upcoming = needsPlayersOpen(match);
  const open = !!post?.open && post.spotsLeft > 0 && upcoming;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <ScreenHeader back title="Find players" subtitle={`${match.home.name} vs ${match.away.name} · ${formatDateTime(match.matchDateTime)}`} />

      {open ? (
        <Card>
          <View style={styles.row}>
            <AppText variant="subheading" style={styles.flex}>
              You need {playersWanted(post)}
            </AppText>
            <Badge label="Posted" tone="success" />
          </View>
          {post.note ? (
            <AppText variant="caption" color={colors.text} style={styles.note}>
              {post.note}
            </AppText>
          ) : null}
          <AppText variant="caption" color={colors.textMuted} style={styles.text}>
            {WHO_SEES}
          </AppText>
          <Button
            title="Stop looking"
            icon={X}
            variant="outline"
            size="sm"
            loading={busy === 'close'}
            onPress={() => run('close', () => closePost(post.id), 'Post closed')}
          />
        </Card>
      ) : upcoming ? (
        <AskForm
          busy={busy === 'ask'}
          onAsk={(data) => run('ask', () => askForPlayers({ matchId: id, ...data }), 'Posted', 'You will be told when a player offers.')}
        />
      ) : (
        <EmptyState icon={UserSearch} title="Too late to look for players" message="You can only ask for players before a match is played." />
      )}

      {post && post.offers.length > 0 ? (
        <>
          <SectionHeader title="Players who offered" meta={String(post.offers.length)} />
          {post.offers.map((o) => (
            <OfferCard key={o.id} offer={o} canAccept={open} busy={busy !== null} onAnswer={(accept) => answer(o, accept)} />
          ))}
        </>
      ) : open ? (
        <AppText variant="caption" color={colors.textMuted} align="center" style={styles.waiting}>
          Nobody has offered yet. You will get a notification.
        </AppText>
      ) : null}
    </Screen>
  );
}

function AskForm({ busy, onAsk }: { busy: boolean; onAsk: (data: { playersNeeded: number; role?: PlayerRole; note?: string }) => void }) {
  const [count, setCount] = useState(1);
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [note, setNote] = useState('');
  return (
    <Card>
      <AppText variant="label" color={colors.text} style={styles.label}>
        How many players do you need?
      </AppText>
      <View style={styles.chips}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />
        ))}
      </View>
      <ChipField label="Playing role (optional)" options={PLAYER_ROLES} labels={roleLabels} value={role} onChange={setRole} />
      <Input label="Note (optional)" placeholder="e.g. Bring your own kit, Rs 300 each" value={note} onChangeText={setNote} maxLength={150} />
      <AppText variant="caption" color={colors.textMuted} style={styles.text}>
        {WHO_SEES}
      </AppText>
      <Button
        title="Ask for players"
        icon={Megaphone}
        loading={busy}
        onPress={() => onAsk({ playersNeeded: count, role: role ?? undefined, note: note.trim() || undefined })}
      />
    </Card>
  );
}

function OfferCard({ offer: o, canAccept, busy, onAnswer }: { offer: Offer; canAccept: boolean; busy: boolean; onAnswer: (accept: boolean) => void }) {
  const { player } = o;
  const about = [player.role ? roleLabels[player.role] : null, player.skillLevel ? skillLabels[player.skillLevel as SkillLevel] : null].filter(Boolean);
  return (
    <Card style={styles.offer}>
      <View style={styles.row}>
        <Pressable
          style={[styles.row, styles.flex]}
          accessibilityRole="button"
          accessibilityLabel={`${player.name}, open profile`}
          onPress={() => router.push({ pathname: '/player/[userId]', params: { userId: player.id } })}
        >
          <Avatar name={player.name} photo={player.photo} size={42} />
          <View style={styles.flex}>
            <AppText variant="subheading" numberOfLines={1}>
              {player.name}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {about.join(' · ') || 'No playing details yet'}
            </AppText>
          </View>
        </Pressable>
        {o.status === 'ACCEPTED' ? <Badge label="In your squad" tone="success" /> : o.status === 'REJECTED' ? <Badge label="Declined" /> : null}
      </View>
      {o.status !== 'REJECTED' ? (
        <View style={styles.buttons}>
          {player.phone ? (
            <Button title="Call" icon={Phone} size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${player.phone}`)} style={styles.flex} />
          ) : null}
          {o.status === 'PENDING' ? (
            <>
              <Button title="No" icon={X} size="sm" variant="outline" disabled={busy} onPress={() => onAnswer(false)} style={styles.flex} />
              {canAccept ? <Button title="Take" icon={Check} size="sm" disabled={busy} onPress={() => onAnswer(true)} style={styles.flex} /> : null}
            </>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  note: { marginTop: 4 },
  text: { marginTop: 4, marginBottom: spacing.sm },
  label: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm },
  waiting: { marginTop: spacing.md },
  offer: { marginBottom: spacing.sm - 4 },
  buttons: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm - 4 },
});
