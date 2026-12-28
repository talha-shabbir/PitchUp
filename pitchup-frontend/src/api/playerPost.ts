import { apiClient } from './client';
import type { PlayerRole } from '../constants/roles';

// "Need players" posts: a captain who is short asks for players, others offer to play.
export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface OpenPost {
  id: string;
  matchId: string;
  team: { id: string; name: string };
  opponent: string;
  matchDateTime: string;
  format: string | null;
  ground: string;
  city: string | null;
  area: string | null;
  mapsLink: string | null;
  role: PlayerRole | null;
  note: string | null;
  open: boolean;
  spotsLeft: number;
  myOffer: OfferStatus | null;
}

export interface MyPost {
  id: string;
  matchId: string;
  open: boolean;
  spotsLeft: number;
  role: PlayerRole | null;
  note: string | null;
  offers: {
    id: string;
    status: OfferStatus;
    player: {
      id: string;
      name: string;
      photo: string | null;
      role: PlayerRole | null;
      skillLevel: string | null;
      phone: string | null;
    };
  }[];
}

export function getOpenPosts(): Promise<OpenPost[]> {
  return apiClient('/player-post');
}

export function offerToPlay(postId: string) {
  return apiClient(`/player-post/${postId}/offer`, { method: 'POST' });
}

export function withdrawOffer(postId: string) {
  return apiClient(`/player-post/${postId}/offer`, { method: 'DELETE' });
}

/** The captain's own post for a match; null when there is none. */
export function getMyPost(matchId: string): Promise<MyPost | null> {
  return apiClient(`/player-post/match/${matchId}`);
}

export function askForPlayers(data: { matchId: string; playersNeeded: number; role?: PlayerRole; note?: string }): Promise<MyPost> {
  return apiClient('/player-post', { method: 'POST', body: JSON.stringify(data) });
}

export function closePost(postId: string) {
  return apiClient(`/player-post/${postId}`, { method: 'DELETE' });
}

export function answerOffer(offerId: string, accept: boolean): Promise<MyPost> {
  return apiClient(`/player-post/offer/${offerId}/${accept ? 'accept' : 'reject'}`, { method: 'PATCH' });
}
