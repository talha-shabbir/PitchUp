import { useState } from 'react';
import { router } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { EmptyState, SectionHeader, SkeletonCards, useToast } from '../ui';
import { acceptChallenge, rejectChallenge } from '../../api/challenge';
import type { useIncomingChallenges, useSentChallenges } from '../../data/hooks';
import { ChallengeCard } from './ChallengeCard';
import { SentChallenges } from './SentChallenges';

interface Props {
  challenges: ReturnType<typeof useIncomingChallenges>;
  sent: ReturnType<typeof useSentChallenges>;
  /** an accepted challenge has become a match */
  onAccepted: () => void;
}

/** Teams that want to play my open match requests, then the challenges I sent. */
export function ChallengeList({ challenges, sent, onAccepted }: Props) {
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

  if (challenges.loading || sent.loading) return <SkeletonCards />;
  const error = challenges.error ?? sent.error;
  if (error) {
    const retry = () => {
      void challenges.reload();
      void sent.reload();
    };
    return <EmptyState icon={Swords} title="Couldn't load challenges" message={error} actionLabel="Try again" onAction={retry} />;
  }
  if (challenges.data.length === 0 && sent.data.length === 0) {
    return (
      <EmptyState
        icon={Swords}
        title="No challenges yet"
        message="When a team challenges one of your match requests, it will appear here. So will the challenges you send."
        actionLabel="Host a match"
        onAction={() => router.push('/home')}
      />
    );
  }
  return (
    <>
      {challenges.data.length > 0 && sent.data.length > 0 ? <SectionHeader title="Waiting for your answer" /> : null}
      {challenges.data.map((c) => (
        <ChallengeCard key={c.id} item={c} busy={busyId === c.id} onAccept={() => act(c.id, true)} onDecline={() => act(c.id, false)} />
      ))}
      <SentChallenges sent={sent} />
    </>
  );
}
