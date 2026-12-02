import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { EmptyState, Screen, ScreenHeader, useToast } from '../../components/ui';
import { ChallengeCard } from '../../components/match/ChallengeCard';
import { acceptChallenge, rejectChallenge } from '../../api/challenge';
import { useIncomingChallenges } from '../../data/hooks';
import { colors, spacing } from '../../theme';

export default function Challenges() {
  const toast = useToast();
  const challenges = useIncomingChallenges();
  const [busyId, setBusyId] = useState<string | null>(null);

  const act = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) {
        await acceptChallenge(id);
        toast.success('Challenge accepted', 'The other captain now confirms the match.');
      } else {
        await rejectChallenge(id);
        toast.show('Challenge declined');
      }
      challenges.reload();
    } catch (err: any) {
      toast.error(accept ? 'Could not accept' : 'Could not decline', err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen inTabs refreshing={challenges.refreshing} onRefresh={challenges.refresh}>
      <ScreenHeader title="Challenges" subtitle="Teams that want to play your open matches." />

      {challenges.loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : challenges.error ? (
        <EmptyState icon={Swords} title="Couldn't load challenges" message={challenges.error} actionLabel="Try again" onAction={challenges.reload} />
      ) : challenges.data.length === 0 ? (
        <EmptyState
          icon={Swords}
          title="No challenges yet"
          message="When a team challenges one of your match requests, it will appear here."
          actionLabel="Host a match"
          onAction={() => router.push('/home')}
        />
      ) : (
        challenges.data.map((c) => (
          <ChallengeCard
            key={c.id}
            item={c}
            busy={busyId === c.id}
            onAccept={() => act(c.id, true)}
            onDecline={() => act(c.id, false)}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.lg },
});
