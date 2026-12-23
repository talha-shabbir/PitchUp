import type { Role } from '../../generated/prisma/enums';

/**
 * The role to show for a squad member.
 * Registered players manage their own role on their profile, so that wins.
 * The role stored on the squad entry is used for guests, and for registered
 * players who haven't chosen a role yet.
 */
export function memberRole(member: {
  role: Role | null;
  user?: { role: Role | null } | null;
}): Role | null {
  return member.user?.role ?? member.role;
}
