import { Client } from '@stomp/stompjs';
import { apiRequest, getAccessToken, refreshAccessToken } from '../lib/auth';
import {
  loadMessages,
  toMessage,
  type Message,
  type MessageResponse,
  type Room,
} from '../lib/chatStore';

// CHAT_ROOM_API.md §4: same service as STOMP SEND, and broadcast on /topic/chat/{roomId}.
export async function sendMessage(roomId: number, content: string) {
  const result = await apiRequest<{ data: MessageResponse }>(
    `/api/v1/chat/rooms/${roomId}/messages`,
    { method: 'POST', body: JSON.stringify({ messageType: 'TEXT', content }) },
    true,
  );
  return toMessage(result.data);
}

export function chatAction(
  room: Pick<Room, 'id' | 'matchId' | 'partnerUserId'>,
  action: 'block' | 'leave' | 'report',
  body: { type?: string; detail?: string } = {},
) {
  if (action === 'leave')
    return apiRequest(`/api/v1/chat/rooms/${room.id}`, { method: 'DELETE' }, true);
  if (action === 'block')
    return apiRequest(`/api/v1/users/${room.partnerUserId}/block`, { method: 'POST' }, true);
  // CHAT_API.md §3
  return apiRequest(
    '/api/v1/reports',
    {
      method: 'POST',
      body: JSON.stringify({
        targetUserId: room.partnerUserId,
        reportType: body.type,
        description: body.detail || null,
        matchId: room.matchId,
      }),
    },
    true,
  );
}

function tokenExpiresWithin(seconds: number) {
  try {
    const payload = getAccessToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return !exp || exp * 1000 - Date.now() < seconds * 1000;
  } catch {
    return true;
  }
}

function socketUrl() {
  const base = import.meta.env.VITE_API_BASE_URL || window.location.origin;
  return `${base.replace(/^http/, 'ws')}/ws/websocket`;
}

/**
 * Subscribes to /topic/chat/{roomId} (WEBSOCKET.md §3-5). Resolves with a disconnect function
 * once the first CONNECTED frame arrives; stompjs reconnects on its own and every reconnect
 * re-subscribes and catches up through REST.
 */
export function connectChat(roomId: number, receive: (message: Message) => void) {
  return new Promise<() => void>((resolve, reject) => {
    let settled = false;
    const client = new Client({
      brokerURL: socketUrl(),
      // Every (re)connect sends a fresh token; a reconnect after 30 minutes would otherwise
      // keep presenting the expired one.
      beforeConnect: async () => {
        if (tokenExpiresWithin(60)) await refreshAccessToken();
        client.connectHeaders = { Authorization: `Bearer ${getAccessToken()}` };
      },
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      reconnectDelay: 2000,
      onConnect: () => {
        client.subscribe(`/topic/chat/${roomId}`, (frame) =>
          receive(toMessage(JSON.parse(frame.body) as MessageResponse)),
        );
        void loadMessages(roomId).catch(() => {
          /* The live subscription still delivers new messages. */
        });
        if (!settled) {
          settled = true;
          resolve(() => void client.deactivate());
        }
      },
      onStompError: (frame) => {
        if (settled) return;
        settled = true;
        void client.deactivate();
        reject(new Error(frame.headers.message || '실시간 채팅에 연결하지 못했어요.'));
      },
      onWebSocketError: () => {
        if (settled) return;
        settled = true;
        void client.deactivate();
        reject(new Error('실시간 채팅에 연결하지 못했어요.'));
      },
    });
    client.activate();
  });
}
