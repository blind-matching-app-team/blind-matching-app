import { apiRequest } from '../lib/auth';
import { toMatchingState, type MatchingState, type QueueResponse } from './matching';

export type RevealStage = 1 | 2 | 3;
export type RevealState = {
  roomId: number;
  stage: RevealStage;
  partner: {
    // Masking is decided server-side; the partial-reveal rule is still pending (BMA-19).
    displayName: string;
    mbti: string;
    region: string;
    commonInterestCount: number;
    // Null below stage 2, or when the partner has not entered a height.
    height: number | null;
    photoUrl: string | null;
  };
  // Null once the final stage is open.
  nextStage: {
    remainingMinutes: number;
    remainingMessages: number;
    requestedByMe: boolean;
    requestedByPartner: boolean;
  } | null;
  rematchTickets: number;
};

// REVEAL_API.md §2-3. Server levels are 0~2; the S10 screen counts stages 1~3.
type RevealStatus = {
  currentLevel: number;
  maxLevelReached: boolean;
  hoursRemainingMinutes: number;
  myMessagesRemaining: number;
  partnerMessagesRemaining: number;
  myConsent: 'PENDING' | 'ACCEPTED';
  incomingRequest: boolean;
};
type MatchDetail = {
  match: {
    chatRoomId: number;
    partner: {
      nickname: string | null;
      nicknameMasked: string | null;
      mbtiCode: string | null;
      regionName: string | null;
      heightCm: number | null;
    };
    commonInterests: string[];
  };
  reveal: RevealStatus;
  rematchTickets: number;
};

function toRevealState({ match, reveal, rematchTickets }: MatchDetail): RevealState {
  const { partner } = match;
  return {
    roomId: match.chatRoomId,
    stage: (reveal.currentLevel + 1) as RevealStage,
    partner: {
      displayName: partner.nickname ?? partner.nicknameMasked ?? '???',
      mbti: partner.mbtiCode ?? 'MBTI 비공개',
      region: partner.regionName ?? '지역 비공개',
      commonInterestCount: match.commonInterests.length,
      height: partner.heightCm,
      // The partner photo has no viewer endpoint yet, so every stage keeps the avatar.
      photoUrl: null,
    },
    nextStage: reveal.maxLevelReached
      ? null
      : {
          remainingMinutes: reveal.hoursRemainingMinutes,
          remainingMessages: reveal.myMessagesRemaining + reveal.partnerMessagesRemaining,
          // A request is the requester's own consent (§4).
          requestedByMe: reveal.myConsent === 'ACCEPTED',
          requestedByPartner: reveal.incomingRequest,
        },
    rematchTickets,
  };
}

export async function readReveal(matchId: number, signal?: AbortSignal) {
  const result = await apiRequest<{ data: MatchDetail }>(
    `/api/v1/matches/${matchId}`,
    { signal },
    true,
  );
  return toRevealState(result.data);
}

// The request/consent responses carry only the reveal status; reload the detail so a level-up
// also refreshes the partner fields it unmasks.
export async function requestNextStage(matchId: number) {
  await apiRequest(`/api/v1/matches/${matchId}/reveal-request`, { method: 'POST' }, true);
  return readReveal(matchId);
}

export async function consentNextStage(matchId: number) {
  await apiRequest(
    `/api/v1/matches/${matchId}/reveal-consent`,
    { method: 'POST', body: JSON.stringify({ consent: true }) },
    true,
  );
  return readReveal(matchId);
}

/** S10-19: ends this match and queues right away (MATCHING_QUEUE_API.md §7). */
export async function rematch(matchId: number): Promise<MatchingState> {
  const result = await apiRequest<{ data: { queue: QueueResponse } }>(
    `/api/v1/matches/${matchId}/rematch`,
    { method: 'POST' },
    true,
  );
  return toMatchingState(result.data.queue);
}
