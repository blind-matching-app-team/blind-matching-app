import { apiRequest } from '../lib/auth';

export const MATCHING_TIMEOUT_MS = 5 * 60 * 1000;
export type MatchingState =
  | { status: 'waiting'; startedAt: number }
  | { status: 'matched'; roomId: number; matchId: number }
  | { status: 'empty' | 'exhausted' };

// MATCHING_QUEUE_API.md §1-2.
export type QueueResponse = {
  status: 'WAITING' | 'MATCHED' | 'TIMEOUT' | 'NONE';
  waitedSeconds: number | null;
  matchId: number | null;
  chatRoomId: number | null;
};

const QUEUE = '/api/v1/matching/queue';

export const matchingErrorCode = (error: unknown) =>
  error instanceof Error ? (error.cause as { code?: string } | undefined)?.code : undefined;

export function toMatchingState(queue: QueueResponse): MatchingState {
  if (queue.status === 'WAITING')
    return { status: 'waiting', startedAt: Date.now() - (queue.waitedSeconds ?? 0) * 1000 };
  if (queue.status === 'MATCHED' && queue.chatRoomId !== null && queue.matchId !== null)
    return { status: 'matched', roomId: queue.chatRoomId, matchId: queue.matchId };
  return { status: 'empty' };
}

// Two concurrent POSTs (StrictMode remount, double click) both pass the server's
// "already waiting" check and create two queue rows; GET then follows the newer one and
// never sees the match. Share the in-flight request instead of aborting and resending it.
let pendingJoin: Promise<MatchingState> | null = null;

async function postJoin() {
  try {
    const result = await apiRequest<{ data: QueueResponse }>(QUEUE, { method: 'POST' }, true);
    return toMatchingState(result.data);
  } catch (error) {
    // PAY_006: no free chance or ticket left → CM-13 purchase modal.
    if (matchingErrorCode(error) === 'PAY_006') return { status: 'exhausted' } as MatchingState;
    throw error;
  } finally {
    pendingJoin = null;
  }
}

export function joinMatching() {
  pendingJoin ??= postJoin();
  return pendingJoin;
}

export async function readMatching(signal: AbortSignal) {
  const result = await apiRequest<{ data: QueueResponse }>(QUEUE, { signal }, true);
  return toMatchingState(result.data);
}

export async function cancelMatching() {
  await apiRequest(QUEUE, { method: 'DELETE' }, true);
  // A match made just before the cancel stays MATCHED and wins (S9-05).
  const state = await readMatching(new AbortController().signal);
  return state.status === 'matched' ? state : null;
}
