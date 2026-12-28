import { apiClient } from './client';

export function getMyTeam() {
  return apiClient('/team/mine');
}

// Teams the user plays in but does not captain (view only).
export function getTeamsPlayingIn(): Promise<Team[]> {
  return apiClient('/team/playing-in');
}

export function updateTeam(
  teamId: string,
  data: {
    name?: string;
    // null removes them
    homeGround?: string | null;
    homeArea?: string | null;
    homeMapsLink?: string | null;
    city?: string | null;
    skillLevel?: string | null;
    preferredFormat?: string | null;
  },
) {
  return apiClient(`/team/${teamId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function createTeam(data: {
  name: string;
  homeGround?: string;
  homeArea?: string;
  homeMapsLink?: string;
  city?: string;
  skillLevel?: string;
  preferredFormat?: string;
}) {
  return apiClient('/team', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
export type TeamMember = {
  id: string;
  name: string;
  role: string | null;
  photo: string | null;
  userId: string | null;
  createdAt: string;
};

export type Team = {
  id: string;
  name: string;
  captainId: string;
  city: string | null;
  homeGround: string | null;
  homeArea: string | null;
  homeMapsLink: string | null;
  preferredFormat: string | null;
  skillLevel: string | null;
  members: TeamMember[];
};

export function getTeamMembers(teamId: string): Promise<TeamMember[]> {
  return apiClient(`/team/${teamId}/members`);
}

// Pass `email` to add a registered player, or `name` for an unregistered one.
export function addTeamMember(
  teamId: string,
  data: { email?: string; name?: string; role?: string },
): Promise<TeamMember> {
  return apiClient(`/team/${teamId}/members`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function removeTeamMember(teamId: string, memberId: string) {
  return apiClient(`/team/${teamId}/members/${memberId}`, {
    method: 'DELETE',
  });
}
