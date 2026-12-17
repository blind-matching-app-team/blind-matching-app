import { apiRequest } from '../lib/auth';

// PAYMENT_API.md "결제 내역": GET /api/v1/payments/me, newest first.
export type PaymentRecord = {
  paymentId: number;
  orderId: string;
  orderName: string | null;
  paymentKind: 'CONSUMABLE' | 'SUBSCRIPTION';
  status: 'READY' | 'DONE' | 'CANCELED' | 'FAILED';
  amount: number;
  currency: string;
  approvedDate: string | null;
};

export async function listMyPayments(signal?: AbortSignal) {
  const result = await apiRequest<{ data: PaymentRecord[] }>(
    '/api/v1/payments/me',
    { signal },
    true,
  );
  return result.data;
}

// CHAT_API.md (BMA-30). The list carries no profile: blocked partners stay anonymous.
export type BlockedUser = { targetUserId: number; reason: string | null; blockedAt: string };

export async function listBlockedUsers(signal?: AbortSignal) {
  const result = await apiRequest<{ data: BlockedUser[] }>(
    '/api/v1/users/me/blocks',
    { signal },
    true,
  );
  return result.data;
}

export async function unblockUser(targetUserId: number) {
  await apiRequest(`/api/v1/users/${targetUserId}/block`, { method: 'DELETE' }, true);
}
