import type { MatchStatus } from '../api/match';
import type { MatchResult } from '../api/result';
import { skillLabels, type SkillLevel } from '../constants/skills';
import { formatDateTime } from '../lib/format';

export interface MatchRequestItem {
  id: string;
  teamId: string;
  teamName: string;
  captainName: string;
  city: string;
  ground: string;
  format: string;
  opponentLevel: string;
  dateTime: string;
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
  ground: string;
  dateTime: string;
  format: string | null;
  status: MatchStatus;
  resultText: string | null;
  /** its time has passed, but it was never scored and has no agreed result */
  needsResult: boolean;
  /** typed in by a captain instead of scored */
  result: MatchResult | null;
  /** the side I captain or play for */
  myTeamId: string;
  /** false = I only play in this match, so the card is view-only */
  isCaptain: boolean;
}

export interface ChallengeItem {
  id: string;
  challengingTeamName: string;
  challengingCaptainName: string;
  matchGround: string;
  matchFormat: string | null;
  matchDateTime: string;
}

export function toMatchRequestItem(raw: any): MatchRequestItem {
  return {
    id: raw.id,
    teamId: raw.teamId,
    teamName: raw.team.name,
    captainName: raw.team.captain.name,
    city: raw.city ?? raw.team.city ?? '',
    ground: raw.ground,
    format: raw.preferredFormat ?? 'Any',
    opponentLevel: raw.skillLevel ? skillLabels[raw.skillLevel as SkillLevel] : 'Any level',
    dateTime: formatDateTime(raw.matchDateTime),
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
    ground: raw.ground,
    dateTime: formatDateTime(raw.matchDateTime),
    format: raw.format ?? null,
    status: raw.status as MatchStatus,
    resultText: raw.resultText ?? null,
    needsResult: raw.needsResult ?? false,
    result: raw.result ?? null,
    myTeamId: raw.myTeamId,
    isCaptain: raw.myRole === 'CAPTAIN',
  };
}

export function toChallengeItem(raw: any): ChallengeItem {
  return {
    id: raw.id,
    challengingTeamName: raw.challengingTeam.name,
    challengingCaptainName: raw.challengingTeam.captain?.name ?? '',
    matchGround: raw.matchRequest.ground,
    matchFormat: raw.matchRequest.preferredFormat ?? null,
    matchDateTime: formatDateTime(raw.matchRequest.matchDateTime),
  };
}
