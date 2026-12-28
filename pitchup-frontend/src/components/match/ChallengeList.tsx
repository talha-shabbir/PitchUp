import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { EmptyState, useToast } from '../ui';
import { acceptChallenge, rejectChallenge } from '../../api/challenge';
import type { useIncomingChallenges } from '../../data/hooks';
import { colors, spacing } from '../../theme';
import { ChallengeCard } from './ChallengeCard';

interface Props {
  challenges: ReturnType<typeof useIncomingChallenges>;
  /** an accepted challenge has become a match */
  onAccepted: () => void;
}

/** Teams that want to play the captain's open match requests. */
export function ChallengeList({ challenges, onAccepted }: Props) {
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const act = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) {
        await acceptChallenge(id);
        toast.success('Challenge accepted', 'The other captain now confirms the match.');
        onAccepted();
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

  if (challenges.loading) return <ActivityIndicator color={colors.primary} style={styles.loader} />;
  if (challenges.error) {
    return <EmptyState icon={Swords} title="Couldn't load challenges" message={challenges.error} actionLabel="Try again" onAction={challenges.reload} />;
  }
  if (challenges.data.length === 0) {
    return (
      <EmptyState
        icon={Swords}
        title="No challenges yet"
        message="When a team challenges one of your match requests, it will appear here."
        actionLabel="Host a match"
        onAction={() => router.push('/home')}
      />
    );
  }
  return challenges.data.map((c) => (
    <ChallengeCard key={c.id} item={c} busy={busyId === c.id} onAccept={() => act(c.id, true)} onDecline={() => act(c.id, false)} />
  ));
}

const styles = StyleSheet.create({
  loader: { marginTop: spacing.lg },
});
