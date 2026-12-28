import { useState } from 'react';
import { SectionHeader, useConfirm, useToast } from '../ui';
import { cancelMatchRequest, updateMatchRequest } from '../../api/matchRequest';
import type { useMyRequests } from '../../data/hooks';
import { toRequestData, type MatchRequestItem } from '../../data/mappers';
import type { PreferredFormat } from '../../constants/formats';
import type { Place } from '../../lib/location';
import { HostMatchSheet, type HostMatchData } from './HostMatchSheet';
import { MatchRequestCard } from './MatchRequestCard';

interface Props {
  requests: ReturnType<typeof useMyRequests>;
  /** my team's home ground, for the edit form */
  home: Place;
  /** a cancelled request also ends its challenges */
  onCancelled: () => void;
}

/** My own match requests that no team has been accepted for yet. */
export function MyRequests({ requests, home, onCancelled }: Props) {
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<MatchRequestItem | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (id: string, data: HostMatchData) => {
    setSaving(true);
    try {
      await updateMatchRequest(id, toRequestData(data));
      toast.success('Match request changed');
      void requests.reload();
      return true;
    } catch (err: any) {
      toast.error('Could not save', err.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id: string) => {
    const yes = await confirm({
      title: 'Cancel this match request?',
      message: 'It is taken off the list, and teams that challenged it are told.',
      confirmLabel: 'Cancel request',
      cancelLabel: 'Keep it',
      danger: true,
    });
    if (!yes) return;
    try {
      await cancelMatchRequest(id);
      toast.show('Match request cancelled');
      onCancelled();
    } catch (err: any) {
      toast.error('Could not cancel', err.message);
    }
    void requests.reload();
  };

  return (
    <>
      {requests.data.length > 0 ? <SectionHeader title="Your open requests" /> : null}
      {requests.data.map((item) => (
        <MatchRequestCard
          key={item.id}
          item={item}
          isOwnTeam
          onEdit={() => {
            setEditing(item);
            setEditOpen(true);
          }}
          onCancel={() => cancel(item.id)}
        />
      ))}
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
          submitting={saving}
          onClose={() => setEditOpen(false)}
          onSubmit={(data) => save(editing.id, data)}
        />
      ) : null}
    </>
  );
}
