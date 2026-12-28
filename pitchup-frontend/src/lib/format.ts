import { formatLabels, type PreferredFormat } from '../constants/formats';

export function formatDateTime(iso: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

/** Like formatDateTime, but "Today" and "Tomorrow" when it is that close. */
export function formatSoon(iso: string, now = new Date()) {
  const date = new Date(iso);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const day =
    date.toDateString() === now.toDateString() ? 'Today' : date.toDateString() === tomorrow.toDateString() ? 'Tomorrow' : null;
  if (!day) return formatDateTime(iso);
  return `${day} · ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatName(format: string | null | undefined) {
  if (!format) return 'Any format';
  return formatLabels[format as PreferredFormat] ?? format;
}

// "just now", "5m ago", "3h ago", "2d ago", then a plain date
export function timeAgo(iso: string, now = Date.now()) {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

/** Who cancelled a match and why, as far as we know. */
export const cancelText = (team: string | null, reason: string | null) =>
  `${team ? `${team} cancelled this match` : 'This match was cancelled'}${reason ? `: ${reason}` : ''}`;

/** "Ali Khan" -> "AK"; "?" when there is no name */
export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
}

export const oversName = (overs: number) => `${overs} ${overs === 1 ? 'over' : 'overs'}`;
