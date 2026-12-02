import { formatLabels, type PreferredFormat } from '../constants/formats';

export function formatDateTime(iso: string) {
  const date = new Date(iso);
  const day = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatName(format: string | null | undefined) {
  if (!format) return 'Any format';
  return formatLabels[format as PreferredFormat] ?? format;
}
