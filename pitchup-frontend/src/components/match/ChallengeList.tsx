import { useState } from 'react';
import { router } from 'expo-router';
import { Swords } from 'lucide-react-native';
import type { Place } from '../../lib/location';
import { EmptyState, SectionHeader, SkeletonCards, useToast } from '../ui';
import { acceptChallenge, rejectChallenge } from '../../api/challenge';
import type { useIncomingChallenges, useMyRequests, useSentChallenges } from '../../data/hooks';
import { usePhone } from '../contact/PhoneProvider';
import { ChallengeCard } from './ChallengeCard';
import { MyRequests } from './MyRequests';
import { SentChallenges } from './SentChallenges';

interface Props {
  requests: ReturnType<typeof useMyRequests>;
  challenges: ReturnType<typeof useIncomingChallenges>;
  sent: ReturnType<typeof useSentChallenges>;
  /** my team's home ground, for editing a request */
  home: Place;
  /** an accepted challenge has become a match */
  onAccepted: () => void;
}

/** My open match requests, the teams that want to play them, then the challenges I sent. */
export function ChallengeList({ requests, challenges, sent, home, onAccepted }: Props) {
  const toast = useToast();
  const { withPhone } = usePhone();
  const [busyId, setBusyId] = useState<string | null>(null);

  const act = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) {
        if (!(await withPhone(() => acceptChallenge(id)))) return;
        toast.success('Challenge accepted', 'The other captain now confirms the match.');
        onAccepted();
        void requests.reload(); // its request is closed now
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

  if (requests.loading || challenges.loading || sent.loading) return <SkeletonCards />;
  const error = requests.error ?? challenges.error ?? sent.error;
  if (error) {
    const retry = () => {
      void requests.reload();
      void challenges.reload();
      void sent.reload();
    };
    return <EmptyState icon={Swords} title="Couldn't load challenges" message={error} actionLabel="Try again" onAction={retry} />;
  }
  if (requests.data.length === 0 && challenges.data.length === 0 && sent.data.length === 0) {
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
      <MyRequests requests={requests} home={home} onCancelled={challenges.reload} />
      {challenges.data.length > 0 && (requests.data.length > 0 || sent.data.length > 0) ? <SectionHeader title="Waiting for your answer" /> : null}
      {challenges.data.map((c) => (
        <ChallengeCard key={c.id} item={c} busy={busyId === c.id} onAccept={() => act(c.id, true)} onDecline={() => act(c.id, false)} />
      ))}
      <SentChallenges sent={sent} />
    </>
  );
}
