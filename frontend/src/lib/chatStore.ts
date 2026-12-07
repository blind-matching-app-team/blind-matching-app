import { useEffect, useSyncExternalStore } from 'react';
import { apiRequest, getUserId } from './auth';

export type Message = { id: string; sender: 'me' | 'partner'; content: string; sentAt: string };
// Same 3-stage blur as S10 (RevealPage): silhouette 10px, partial 2px, full 0.
export function revealBlur(stage: number) {
  return ({ 1: 10, 2: 2 } as Record<number, number>)[stage] ?? 0;
}
export type Room = {
  id: number;
  matchId: number;
  partnerUserId: number;
  partnerName: string;
  lastMessage: string;
  lastSeenAt: string;
  unreadCount: number;
  isClosed: boolean;
  revealStage: number;
  revealPercent: number;
  isOnline: boolean;
  messages: Message[];
};
type ChatState = {
  rooms: Room[];
  // False until the first room list arrives, so pages can tell loading from not found.
  loaded: boolean;
  readNotifications: number[];
};

// CHAT_ROOM_API.md §1, CHAT_API.md §2.
type RoomResponse = {
  chatRoomId: number;
  matchId: number;
  partnerUserId: number;
  status: 'ACTIVE' | 'ENDED';
  partner: { nickname: string | null; nicknameMasked?: string | null } | null;
  lastMessage: string | null;
  lastMessageDate: string | null;
  unreadCount: number;
  revealLevel: number;
};
export type MessageResponse = {
  messageId: number;
  senderUserId: number;
  content: string;
  sendDate: string;
};

const listeners = new Set<() => void>();
let owner = '';
let state: ChatState = { rooms: [], loaded: false, readNotifications: [] };
let pendingRefresh: Promise<void> | null = null;

function snapshot() {
  const key = `bma-chat-v2-${getUserId() ?? 'guest'}`;
  if (owner !== key) {
    owner = key;
    let readNotifications: number[] = [];
    try {
      readNotifications = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      /* Notification read marks are a per-device convenience. */
    }
    state = { rooms: [], loaded: false, readNotifications };
  }
  return state;
}
function update(next: ChatState) {
  state = next;
  try {
    localStorage.setItem(owner, JSON.stringify(state.readNotifications));
  } catch {
    /* In-memory fallback. */
  }
  listeners.forEach((listener) => listener());
}

export function toMessage(message: MessageResponse): Message {
  return {
    id: String(message.messageId),
    sender: message.senderUserId === getUserId() ? 'me' : 'partner',
    content: message.content,
    sentAt: message.sendDate,
  };
}

function lastSeenLabel(date: string | null) {
  if (!date) return '';
  const sent = new Date(date);
  const days = Math.floor(
    (new Date().setHours(0, 0, 0, 0) - new Date(sent).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days <= 0) return sent.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  return days === 1 ? '어제' : `${days}일 전`;
}

function toRoom(room: RoomResponse, previous?: Room): Room {
  return {
    id: room.chatRoomId,
    matchId: room.matchId,
    partnerUserId: room.partnerUserId,
    // Stage 0/1 hide the nickname server-side (S6-09 "???").
    partnerName: room.partner?.nickname ?? '???',
    lastMessage: room.lastMessage ?? '',
    lastSeenAt: lastSeenLabel(room.lastMessageDate),
    unreadCount: room.unreadCount,
    isClosed: room.status === 'ENDED',
    revealStage: room.revealLevel + 1,
    revealPercent: previous?.revealPercent ?? 0,
    isOnline: false,
    messages: previous?.messages ?? [],
  };
}

function patchRoom(roomId: number, change: (room: Room) => Room) {
  const current = snapshot();
  update({
    ...current,
    rooms: current.rooms.map((room) => (room.id === roomId ? change(room) : room)),
  });
}

/** Reloads the room list (S6) while keeping already loaded conversations. */
export function refreshRooms() {
  if (getUserId() === null) return Promise.resolve();
  pendingRefresh ??= apiRequest<{ data: RoomResponse[] }>('/api/v1/chat/rooms', {}, true)
    .then((result) => {
      const current = snapshot();
      update({
        ...current,
        loaded: true,
        rooms: result.data.map((room) =>
          toRoom(
            room,
            current.rooms.find((item) => item.id === room.chatRoomId),
          ),
        ),
      });
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

/** Latest page of a conversation, oldest first; also the reconnect catch-up (WEBSOCKET.md §5). */
export async function loadMessages(roomId: number) {
  const result = await apiRequest<{ data: { content: MessageResponse[] } }>(
    `/api/v1/chat/rooms/${roomId}/messages?page=0&size=100`,
    {},
    true,
  );
  const messages = result.data.content.map(toMessage).reverse();
  patchRoom(roomId, (room) => {
    const known = new Set(messages.map((message) => message.id));
    // Keep live messages that arrived after this page was read.
    const newer = room.messages.filter(
      (message) => !known.has(message.id) && Number(message.id) > Number(messages.at(-1)?.id ?? 0),
    );
    return { ...room, messages: [...messages, ...newer] };
  });
}

/** S10-05 progress for the room's match (MATCH reveal state). */
export async function refreshReveal(roomId: number) {
  const room = snapshot().rooms.find((item) => item.id === roomId);
  if (!room) return;
  const result = await apiRequest<{ data: { currentLevel: number; progressRate: number } }>(
    `/api/v1/matches/${room.matchId}/reveal`,
    {},
    true,
  );
  patchRoom(roomId, (item) => ({
    ...item,
    revealStage: result.data.currentLevel + 1,
    revealPercent: result.data.progressRate,
  }));
}

export function useChatStore() {
  useEffect(() => {
    refreshRooms().catch(() => {
      /* Pages keep the last list; the next mount retries. */
    });
  }, []);
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, snapshot);
}
export const getRooms = () => snapshot().rooms;
export function markRoomRead(id: number) {
  const room = snapshot().rooms.find((item) => item.id === id);
  const last = room?.messages.at(-1);
  if (!room || !last) return;
  if (room.unreadCount) patchRoom(id, (item) => ({ ...item, unreadCount: 0 }));
  apiRequest(`/api/v1/chat/rooms/${id}/read?messageId=${last.id}`, { method: 'PUT' }, true).catch(
    () => {
      /* The server keeps the older read position; the next read call catches up. */
    },
  );
}
export function leaveRoom(id: number) {
  const current = snapshot();
  update({ ...current, rooms: current.rooms.filter((room) => room.id !== id) });
}
export function markNotificationsRead(ids: number[]) {
  const current = snapshot();
  update({ ...current, readNotifications: [...new Set([...current.readNotifications, ...ids])] });
}
export function appendMessage(roomId: number, message: Message) {
  patchRoom(roomId, (room) => {
    if (room.messages.some((item) => item.id === message.id)) return room;
    return {
      ...room,
      messages: [...room.messages, message],
      lastMessage: message.content,
      lastSeenAt: lastSeenLabel(message.sentAt),
      unreadCount: room.unreadCount + (message.sender === 'partner' ? 1 : 0),
    };
  });
}

export const reportTypes = [
  ['ABUSE', '욕설 및 괴롭힘'],
  ['FAKE', '허위 프로필'],
  ['FRAUD', '사기 및 금전 요구'],
  ['SEXUAL', '부적절한 성적 콘텐츠'],
  ['ETC', '기타'],
] as const;
