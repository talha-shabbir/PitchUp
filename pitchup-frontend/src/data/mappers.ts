import type { MatchStatus } from '../api/match';
import type { MatchRequestData } from '../api/matchRequest';
import type { MatchResult } from '../api/result';
import type { HostMatchData } from '../components/match/HostMatchSheet';
import { skillLabels, type SkillLevel } from '../constants/skills';
import { cancelText, formatDateTime } from '../lib/format';
import type { Place } from '../lib/location';

export interface MatchRequestItem {
  id: string;
  teamId: string;
  teamName: string;
  captainName: string;
  place: Place;
  format: string;
  opponentLevel: string;
  dateTime: string;
  /** the date as the server sent it, and the wanted level, for the edit form */
  matchDateTime: string;
  skillLevel: SkillLevel | null;
  /** status of the challenge my team already sent to this request, if any */
  myChallengeStatus: 'PENDING' | 'ACCEPTED' | 'REJECTED' | null;
}

export interface MyMatchItem {
  id: string;
  homeTeamId: string;
  homeTeamName: string;
  homeCaptainName: string;
  homeCaptainEmail: string | null;
  homeCaptainPhone: string | null;
  challengingTeamId: string;
  challengingTeamName: string;
  challengingCaptainName: string;
  challengingCaptainEmail: string | null;
  challengingCaptainPhone: string | null;
  place: Place;
  dateTime: string;
  format: string | null;
  status: MatchStatus;
  resultText: string | null;
  /** its time has passed, but it was never scored and has no agreed result */
  needsResult: boolean;
  /** typed in by a captain instead of scored */
  result: MatchResult | null;
  /** e.g. "Lions cancelled this match: Rain"; null unless cancelled */
  cancelText: string | null;
  /** the side I captain or play for */
  myTeamId: string;
  /** false = I only play in this match, so the card is view-only */
  isCaptain: boolean;
}

export interface ChallengeItem {
  id: string;
  challengingTeamName: string;
  challengingCaptainName: string;
  place: Place;
  matchFormat: string | null;
  matchDateTime: string;
}

// The location belongs to the match request. A request without a city is played in
// the host team's city, when the server sent that team along.
function toPlace(request: any): Place {
  return {
    ground: request.ground,
    city: request.city ?? request.team?.city ?? '',
    area: request.area ?? '',
    mapsLink: request.mapsLink ?? '',
  };
}

/** The team's home ground, to fill in the form when hosting. */
export function toHomePlace(team: any): Place {
  return {
    ground: team?.homeGround ?? '',
    city: team?.city ?? '',
    area: team?.homeArea ?? '',
    mapsLink: team?.homeMapsLink ?? '',
  };
}

/** What the host form collected, as the server wants it. */
export function toRequestData(data: HostMatchData): MatchRequestData {
  return {
    ground: data.place.ground,
    area: data.place.area,
    city: data.place.city,
    mapsLink: data.place.mapsLink || undefined,
    matchDateTime: data.matchDateTime,
    preferredFormat: data.format,
    skillLevel: data.opponentLevel,
  };
}

export function toMatchRequestItem(raw: any): MatchRequestItem {
  return {
    id: raw.id,
    teamId: raw.teamId,
    teamName: raw.team.name,
    captainName: raw.team.captain.name,
    place: toPlace(raw),
    format: raw.preferredFormat ?? 'Any',
    opponentLevel: raw.skillLevel ? skillLabels[raw.skillLevel as SkillLevel] : 'Any level',
    dateTime: formatDateTime(raw.matchDateTime),
    matchDateTime: raw.matchDateTime,
    skillLevel: raw.skillLevel ?? null,
    myChallengeStatus: raw.myChallengeStatus ?? null,
  };
}

export function toMyMatchItem(raw: any): MyMatchItem {
  const host = raw.matchRequest.team;
  const challenger = raw.challenge.challengingTeam;
  return {
    id: raw.id,
    homeTeamId: host.id,
    homeTeamName: host.name,
    homeCaptainName: host.captain.name,
    homeCaptainEmail: host.captain.email,
    homeCaptainPhone: host.captain.phone ?? null,
    challengingTeamId: challenger.id,
    challengingTeamName: challenger.name,
    challengingCaptainName: challenger.captain.name,
    challengingCaptainEmail: challenger.captain.email,
    challengingCaptainPhone: challenger.captain.phone ?? null,
    place: toPlace(raw.matchRequest),
    dateTime: formatDateTime(raw.matchDateTime),
    format: raw.format ?? null,
    status: raw.status as MatchStatus,
    resultText: raw.resultText ?? null,
    needsResult: raw.needsResult ?? false,
    result: raw.result ?? null,
    cancelText:
      raw.status === 'CANCELLED'
        ? cancelText([host, challenger].find((t) => t.id === raw.cancelledByTeamId)?.name ?? null, raw.cancelReason ?? null)
        : null,
    myTeamId: raw.myTeamId,
    isCaptain: raw.myRole === 'CAPTAIN',
  };
}

export function toChallengeItem(raw: any): ChallengeItem {
  return {
    id: raw.id,
    challengingTeamName: raw.challengingTeam.name,
    challengingCaptainName: raw.challengingTeam.captain?.name ?? '',
    place: toPlace(raw.matchRequest),
    matchFormat: raw.matchRequest.preferredFormat ?? null,
    matchDateTime: formatDateTime(raw.matchRequest.matchDateTime),
  };
}

export interface SentChallenge {
  id: string;
  status: 'PENDING' | 'REJECTED';
  request: MatchRequestItem;
}

export function toSentChallenge(raw: any): SentChallenge {
  return { id: raw.id, status: raw.status, request: toMatchRequestItem(raw.matchRequest) };
}
