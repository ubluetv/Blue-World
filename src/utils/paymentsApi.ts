/**
 * paymentsApi — depósitos, confirmação PayPal e saques reais.
 *
 * O servidor é a fonte de verdade: os BC só são creditados após confirmação
 * do provedor (ou aprovação administrativa, no caso de banco/Blue World Pay).
 */
import { apiUrl } from '../config/server';

export type PaymentMethod = 'paypal' | 'bank' | 'blueworld';

export type PaymentOrder = {
  id: string;
  reference: string;
  method: PaymentMethod;
  amountMT: number;
  feeMT: number;
  netMT: number;
  amountBC: number;
  status: 'pending' | 'pending_review' | 'completed' | 'failed' | 'expired' | 'refunded';
  createdAt: string;
  confirmedAt?: string | null;
  emailSent?: boolean;
  email?: string;
  approveUrl?: string;
  payUrl?: string;
  bank?: { banco: string; titular: string; iban: string; swift: string };
  instructions?: string;
  wallets?: Array<{ id: string; label: string; hint: string }>;
  amountUSD?: number;
  currency?: string;
};

export type PayoutRequest = {
  id: string;
  reference: string;
  method: 'paypal' | 'bank';
  amountBC: number;
  amountMT: number;
  feeMT: number;
  netMT: number;
  status: 'pending' | 'processing' | 'paid' | 'rejected' | 'failed';
  destination: string;
  holder: string;
  bankName: string;
  providerBatchId?: string | null;
  note?: string;
  createdAt: string;
  processedAt?: string | null;
};

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(apiUrl(path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const err: any = new Error(data?.error || 'Não foi possível concluir a operação.');
    err.status = res.status;
    err.code = data?.code;
    err.payload = data;
    throw err;
  }
  return (data ?? {}) as T;
}

export const paymentsApi = {
  create(token: string, payload: { method: PaymentMethod; amountMT: number }): Promise<{ ok: boolean; order: PaymentOrder }> {
    return request('/api/payments/create', { method: 'POST', token, body: payload });
  },

  status(reference: string): Promise<{ ok: boolean; order: PaymentOrder }> {
    return request(`/api/payments/status/${encodeURIComponent(reference)}`);
  },

  capture(token: string, reference: string): Promise<{ ok: boolean; order: PaymentOrder; alreadyCompleted?: boolean }> {
    return request('/api/payments/paypal/capture', { method: 'POST', token, body: { reference } });
  },

  myPayments(token: string): Promise<{ ok: boolean; orders: PaymentOrder[] }> {
    return request('/api/payments/me', { token });
  },

  requestPayout(
    token: string,
    payload: {
      method: 'paypal' | 'bank';
      amountBC: number;
      destination: string;
      holder?: string;
      bankName?: string;
      note?: string;
    }
  ): Promise<{ ok: boolean; payout: PayoutRequest; wallet?: any; message?: string }> {
    return request('/api/payouts/request', { method: 'POST', token, body: payload });
  },

  myPayouts(token: string): Promise<{ ok: boolean; payouts: PayoutRequest[] }> {
    return request('/api/payouts/me', { token });
  },
};
