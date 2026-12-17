import { apiRequest } from '../lib/auth';

// Mirrors backend/docs/PAYMENT_API.md (BMA-84).
export type Product = {
  productId: number;
  productCode: string;
  productName: string;
  productType: 'ITEM' | 'SUBSCRIPTION';
  price: number;
  currency: string;
  benefit: {
    itemType?: string;
    quantity?: number;
    monthlyGrants?: Record<string, number>;
    carryOverMonths?: number;
    precisionMatching?: boolean;
    revealWaitSkip?: boolean;
  };
};

const BASE = '/api/v1/payments';

export async function readProducts(signal: AbortSignal) {
  const result = await apiRequest<{ data: Product[] }>(`${BASE}/products`, { signal }, true);
  return result.data;
}

export async function readSubscription(signal: AbortSignal) {
  const result = await apiRequest<{ data: { subscribed: boolean } }>(
    `${BASE}/subscription`,
    { signal },
    true,
  );
  return result.data;
}

// Toss rule: 6~64 chars of letters, digits, - and _ (PAYMENT_API.md §2).
const newOrderId = () => `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// The Toss payment widget is not integrated yet. Until it is, the paymentKey/authKey below are
// placeholders the backend's stub gateway (PAYMENT_GATEWAY=stub, the local default) accepts;
// with PAYMENT_GATEWAY=toss they are rejected as PAY_002. Swap in the widget's values here.
export async function purchaseItem(productCode: string) {
  const orderId = newOrderId();
  await apiRequest(
    `${BASE}/consumable`,
    {
      method: 'POST',
      body: JSON.stringify({ productCode, orderId, paymentKey: `stub-${orderId}` }),
    },
    true,
  );
}

export async function subscribe(productCode: string) {
  await apiRequest(
    `${BASE}/subscription`,
    {
      method: 'POST',
      body: JSON.stringify({ productCode, authKey: `stub-auth-${Date.now()}` }),
    },
    true,
  );
}
