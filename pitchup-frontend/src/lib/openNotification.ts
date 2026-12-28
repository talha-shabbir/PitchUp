import { router } from 'expo-router';
import type { NotificationType } from '../api/notification';

/** Where tapping a notification takes you, in the list and on the phone's lock screen. */
export function openNotification({ type, matchId }: { type: NotificationType; matchId: string | null }) {
  switch (type) {
    case 'CHALLENGE_RECEIVED':
    case 'REQUEST_CHANGED':
    case 'REQUEST_CANCELLED':
      return router.push('/matches?filter=challenges');
    // the Confirm button for a pending match lives on its card in the Matches tab
    case 'CHALLENGE_ACCEPTED':
      return router.push('/matches?filter=upcoming');
    case 'PLAYER_DECLINED':
      return router.push('/need-players');
  }
  if (!matchId) return;
  const params = { id: matchId };
  if (type === 'MATCH_COMPLETED') return router.push({ pathname: '/match/[id]/scorecard', params });
  if (type === 'PLAYER_OFFER') return router.push({ pathname: '/match/[id]/players', params });
  router.push({ pathname: '/match/[id]', params });
}
