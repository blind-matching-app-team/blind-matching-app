import { apiRequest } from '../lib/auth';

// NOTIFICATION_API.md §1. Absent values are always present as null.
export type NotificationItem = {
  notificationId: number;
  type: 'MATCH' | 'MESSAGE' | 'REVEAL' | 'REPORT' | 'SYSTEM';
  eventCode: string;
  title: string;
  content: string | null;
  target: {
    screen: string | null;
    matchId: number | null;
    chatRoomId: number | null;
    userId: number | null;
  } | null;
  read: boolean;
  createdDate: string;
};

type Page<T> = { content: T[]; last: boolean };

export async function listNotifications(signal?: AbortSignal) {
  const result = await apiRequest<{ data: Page<NotificationItem> }>(
    '/api/v1/notifications?page=0&size=50',
    { signal },
    true,
  );
  return result.data.content;
}

export async function readUnreadCount(signal?: AbortSignal) {
  const result = await apiRequest<{ data: { unreadCount: number } }>(
    '/api/v1/notifications/unread-count',
    { signal },
    true,
  );
  return result.data.unreadCount;
}

export async function markNotificationRead(notificationId: number) {
  await apiRequest(`/api/v1/notifications/${notificationId}/read`, { method: 'PUT' }, true);
}

export async function markAllNotificationsRead() {
  await apiRequest('/api/v1/notifications/read-all', { method: 'PUT' }, true);
}

// §4: S10 reveal, S11 chat room, S5 hub; screen=null means the item does not navigate.
export function notificationRoute(item: NotificationItem): string | null {
  const target = item.target;
  if (!target?.screen) return null;
  if (target.screen === 'S10' && target.matchId) return `/matching/${target.matchId}/reveal`;
  if (target.screen === 'S11' && target.chatRoomId) return `/chat/${target.chatRoomId}`;
  return '/';
}
