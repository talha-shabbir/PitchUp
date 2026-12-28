import { useState } from 'react';
import { View } from 'react-native';
import { Undo2 } from 'lucide-react-native';
import { Button, SectionHeader, useConfirm, useToast } from '../ui';
import { withdrawChallenge } from '../../api/challenge';
import type { useSentChallenges } from '../../data/hooks';
import type { SentChallenge } from '../../data/mappers';
import { MatchRequestCard } from './MatchRequestCard';

/** Challenges my team sent. Accepted ones have become matches and aren't here. */
export function SentChallenges({ sent }: { sent: ReturnType<typeof useSentChallenges> }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busyId, setBusyId] = useState<string | null>(null);

  const withdraw = async ({ id, request }: SentChallenge) => {
    const yes = await confirm({
      title: 'Take back this challenge?',
      message: `${request.teamName} will no longer see it. You can challenge them again later.`,
      confirmLabel: 'Take back',
      cancelLabel: 'Keep it',
      danger: true,
    });
    if (!yes) return;
    setBusyId(id);
    try {
      await withdrawChallenge(id);
      toast.show('Challenge taken back');
    } catch (e: any) {
      toast.error('Could not take it back', e.message);
    } finally {
      setBusyId(null);
      void sent.reload();
    }
  };

  if (sent.data.length === 0) return null;
  return (
    <View>
      <SectionHeader title="Sent by you" />
      {sent.data.map((c) => (
        <MatchRequestCard
          key={c.id}
          item={c.request}
          footer={
            c.status === 'PENDING' ? (
              <Button title="Waiting for an answer · Take back" icon={Undo2} size="sm" variant="outline" loading={busyId === c.id} onPress={() => withdraw(c)} />
            ) : (
              <Button title="Declined" size="sm" variant="secondary" disabled />
            )
          }
        />
      ))}
    </View>
  );
}
