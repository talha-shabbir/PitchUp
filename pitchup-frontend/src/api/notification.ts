import { apiClient } from './client';

// In-app notifications (6.9). The backend creates them when challenges and
// matches change; the app only lists them and marks them as read.
export type NotificationType =
  | 'CHALLENGE_RECEIVED'
  | 'CHALLENGE_ACCEPTED'
  | 'CHALLENGE_REJECTED'
  | 'MATCH_CONFIRMED'
  | 'MATCH_CANCELLED'
  | 'MATCH_STARTED'
  | 'MATCH_COMPLETED'
  | 'RESULT_ENTERED'
  | 'RESULT_REJECTED'
  | 'REQUEST_CHANGED'
  | 'REQUEST_CANCELLED'
  | 'PLAYER_OFFER'
  | 'PLAYER_ACCEPTED'
  | 'PLAYER_DECLINED';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  matchId: string | null;
  readAt: string | null;
  createdAt: string;
}

export function getNotifications(): Promise<AppNotification[]> {
  return apiClient('/notification');
}

export async function getUnreadCount(): Promise<number> {
  const { count } = await apiClient('/notification/unread-count');
  return count;
}

export function markNotificationRead(id: string): Promise<AppNotification> {
  return apiClient(`/notification/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead(): Promise<{ count: number }> {
  return apiClient('/notification/read-all', { method: 'PATCH' });
}

// The phone this user is logged in on, for alerts while the app is closed.
export function addDevice(token: string) {
  return apiClient('/notification/device', { method: 'POST', body: JSON.stringify({ token }) });
}

export function removeDevice(token: string) {
  return apiClient('/notification/device', { method: 'DELETE', body: JSON.stringify({ token }) });
}
