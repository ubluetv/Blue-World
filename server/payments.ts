/**
 * payments — Motor de pagamentos do Blue World (lado do servidor).
 *
 * Regras:
 *   • Depósitos: PayPal (Checkout), transferência bancária (referência) e
 *     Blue World Pay (M-Pesa / e-Mola). Os BC só entram na carteira quando o
 *     pagamento é confirmado — nunca por ação do cliente.
 *   • Saques: PayPal Payouts (quando ativado) ou transferência bancária com
 *     aprovação manual. O saldo é debitado no momento do pedido e devolvido
 *     se o pedido for rejeitado.
 *   • Tudo é persistido em SQLite (payment_orders / payout_requests), para
 *     sobreviver a reinícios e permitir auditoria.
 *
 * Endpoints montados em server.ts:
 *   POST /api/payments/create
 *   POST /api/payments/paypal/capture
 *   POST /api/payments/paypal/webhook
 *   POST /api/payments/confirm          (admin)
 *   GET  /api/payments/status/:reference
 *   GET  /api/payments/me               (auth)
 *   GET  /api/payments/list             (admin)
 *   GET  /api/payments/emails           (admin)
 *   POST /api/payouts/request           (auth)
 *   GET  /api/payouts/me                (auth)
 *   GET  /api/payouts/list              (admin)
 *   POST /api/payouts/:id/approve       (admin)
 *   POST /api/payouts/:id/reject        (admin)
 */
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, creditWallet, debitWallet, ensureWallet, getWallet } from './worldStore';
import { requireAuth, updateUserGame, userFromRequest } from './auth';

// ---------- Configuração ----------
const BLUE_COINS_PER_MT = 10;
const EXCHANGE_FEE = 0.05;
const MIN_DEPOSIT_MT = 20;
const MIN_PAYOUT_BC = 20 * BLUE_COINS_PER_MT;

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID || '';
const PAYPAL_SECRET = process.env.PAYPAL_SECRET || '';
const PAYPAL_ENV = process.env.PAYPAL_ENV || 'sandbox';
const PAYPAL_WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID || '';
const PAYPAL_PAYOUTS_ENABLED = process.env.PAYPAL_PAYOUTS_ENABLED === 'true';
/** Quantos MT valem 1 unidade da moeda PayPal (USD por omissão). */
const MT_PER_PAYPAL_UNIT = Math.max(0.01, Number(process.env.MT_PER_USD) || 63.9);
const PAYPAL_CURRENCY = (process.env.PAYPAL_CURRENCY || 'USD').toUpperCase();

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const MAIL_FROM = process.env.MAIL_FROM || 'Blue World <no-reply@blueworld.game>';
const BLUEWORLD_PAY_URL = process.env.BLUEWORLD_PAY_URL || 'https://pay.blueworld.game';
const BANK_DETAILS = {
  banco: process.env.BANK_NAME || 'Banco Blue World',
  titular: process.env.BANK_ACCOUNT_NAME || 'Bluewhite Corporation',
  iban: process.env.BANK_IBAN || 'MO00 0000 0000 0000 0000 0',
  swift: process.env.BANK_SWIFT || 'BLUEWMOM',
};

const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const ADMIN_EMAILS = new Set(
  String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

export type PaymentMethod = 'paypal' | 'bank' | 'blueworld';
export type PaymentStatus = 'pending' | 'pending_review' | 'completed' | 'failed' | 'expired' | 'refunded';
export type PayoutMethod = 'paypal' | 'bank';
export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'rejected' | 'failed';

export type PaymentOrder = {
  id: string;
  userId: string;
  citizenId: string;
  email: string;
  method: PaymentMethod;
  amountMT: number;
  feeMT: number;
  netMT: number;
  amountBC: number;
  status: PaymentStatus;
  reference: string;
  providerOrderId: string | null;
  providerData: any;
  createdAt: string;
  confirmedAt: string | null;
  emailSent: boolean;
};

export type PayoutRequest = {
  id: string;
  userId: string;
  citizenId: string;
  email: string;
  method: PayoutMethod;
  amountBC: number;
  amountMT: number;
  feeMT: number;
  netMT: number;
  status: PayoutStatus;
  reference: string;
  destination: string;
  holder: string;
  bankName: string;
  providerBatchId: string | null;
  note: string;
  createdAt: string;
  processedAt: string | null;
};

// ---------- Schema ----------
let schemaReady = false;

function ensureSchema() {
  if (schemaReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS payment_orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      citizen_id TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      method TEXT NOT NULL,
      amount_mt REAL NOT NULL,
      fee_mt REAL NOT NULL,
      net_mt REAL NOT NULL,
      amount_bc INTEGER NOT NULL,
      status TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE,
      provider_order_id TEXT,
      provider_data TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      confirmed_at TEXT,
      email_sent INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS payout_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      citizen_id TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      method TEXT NOT NULL,
      amount_bc INTEGER NOT NULL,
      amount_mt REAL NOT NULL,
      fee_mt REAL NOT NULL,
      net_mt REAL NOT NULL,
      status TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE,
      destination TEXT NOT NULL DEFAULT '',
      holder TEXT NOT NULL DEFAULT '',
      bank_name TEXT NOT NULL DEFAULT '',
      provider_batch_id TEXT,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      processed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_payout_requests_user ON payout_requests(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_payout_requests_status ON payout_requests(status, created_at DESC);
  `);
  schemaReady = true;
}

// ---------- Utilitários ----------
export function mtToBC(amountMT: number): number {
  return Math.round(amountMT * BLUE_COINS_PER_MT * (1 - EXCHANGE_FEE));
}

export function bcToMT(amountBC: number): number {
  return (Math.max(0, amountBC) / BLUE_COINS_PER_MT) * (1 - EXCHANGE_FEE);
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function bool(value: unknown): boolean {
  return value === 1 || value === true || value === '1';
}

function rowToOrder(row: any): PaymentOrder {
  let providerData: any = {};
  try {
    providerData = row.provider_data ? JSON.parse(row.provider_data) : {};
  } catch {}
  return {
    id: String(row.id),
    userId: String(row.user_id || ''),
    citizenId: String(row.citizen_id || ''),
    email: String(row.email || ''),
    method: row.method as PaymentMethod,
    amountMT: num(row.amount_mt),
    feeMT: num(row.fee_mt),
    netMT: num(row.net_mt),
    amountBC: Math.round(num(row.amount_bc)),
    status: row.status as PaymentStatus,
    reference: String(row.reference),
    providerOrderId: row.provider_order_id ? String(row.provider_order_id) : null,
    providerData,
    createdAt: String(row.created_at),
    confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
    emailSent: bool(row.email_sent),
  };
}

function rowToPayout(row: any): PayoutRequest {
  return {
    id: String(row.id),
    userId: String(row.user_id || ''),
    citizenId: String(row.citizen_id || ''),
    email: String(row.email || ''),
    method: row.method as PayoutMethod,
    amountBC: Math.round(num(row.amount_bc)),
    amountMT: num(row.amount_mt),
    feeMT: num(row.fee_mt),
    netMT: num(row.net_mt),
    status: row.status as PayoutStatus,
    reference: String(row.reference),
    destination: String(row.destination || ''),
    holder: String(row.holder || ''),
    bankName: String(row.bank_name || ''),
    providerBatchId: row.provider_batch_id ? String(row.provider_batch_id) : null,
    note: String(row.note || ''),
    createdAt: String(row.created_at),
    processedAt: row.processed_at ? String(row.processed_at) : null,
  };
}

function findOrderByReference(reference: string): PaymentOrder | null {
  ensureSchema();
  const row = getDb().prepare('SELECT * FROM payment_orders WHERE reference = ?').get(reference) as any;
  return row ? rowToOrder(row) : null;
}

function findOrderById(id: string): PaymentOrder | null {
  ensureSchema();
  const row = getDb().prepare('SELECT * FROM payment_orders WHERE id = ?').get(id) as any;
  return row ? rowToOrder(row) : null;
}

function findOrderByProviderId(providerOrderId: string): PaymentOrder | null {
  ensureSchema();
  const row = getDb()
    .prepare('SELECT * FROM payment_orders WHERE provider_order_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(providerOrderId) as any;
  return row ? rowToOrder(row) : null;
}

function findPayoutById(id: string): PayoutRequest | null {
  ensureSchema();
  const row = getDb().prepare('SELECT * FROM payout_requests WHERE id = ?').get(id) as any;
  return row ? rowToPayout(row) : null;
}

function saveOrder(order: PaymentOrder) {
  ensureSchema();
  getDb()
    .prepare(`
      UPDATE payment_orders SET
        status = ?, provider_order_id = ?, provider_data = ?, confirmed_at = ?, email_sent = ?
      WHERE id = ?
    `)
    .run(
      order.status,
      order.providerOrderId,
      JSON.stringify(order.providerData || {}),
      order.confirmedAt,
      order.emailSent ? 1 : 0,
      order.id
    );
}

function savePayout(payout: PayoutRequest) {
  ensureSchema();
  getDb()
    .prepare(`
      UPDATE payout_requests SET
        status = ?, provider_batch_id = ?, processed_at = ?, note = ?
      WHERE id = ?
    `)
    .run(payout.status, payout.providerBatchId, payout.processedAt, payout.note, payout.id);
}

function publicProvider(order: PaymentOrder) {
  const data = order.providerData || {};
  return {
    approveUrl: data.approveUrl,
    payUrl: data.payUrl,
    bank: data.bank,
    instructions: data.instructions,
    wallets: data.wallets,
    paypalOrderId: data.paypalOrderId,
    amountUSD: data.amountUSD,
    currency: data.currency,
    simulated: false,
  };
}

function publicOrder(order: PaymentOrder) {
  return {
    id: order.id,
    reference: order.reference,
    method: order.method,
    amountMT: order.amountMT,
    feeMT: order.feeMT,
    netMT: order.netMT,
    amountBC: order.amountBC,
    status: order.status,
    createdAt: order.createdAt,
    confirmedAt: order.confirmedAt,
    emailSent: order.emailSent,
    email: order.email,
    ...publicProvider(order),
  };
}

function publicPayout(payout: PayoutRequest) {
  return {
    id: payout.id,
    reference: payout.reference,
    method: payout.method,
    amountBC: payout.amountBC,
    amountMT: payout.amountMT,
    feeMT: payout.feeMT,
    netMT: payout.netMT,
    status: payout.status,
    destination: payout.destination,
    holder: payout.holder,
    bankName: payout.bankName,
    providerBatchId: payout.providerBatchId,
    note: payout.note,
    createdAt: payout.createdAt,
    processedAt: payout.processedAt,
  };
}

/** Admin: token no header `x-admin-token`/`Authorization: Admin …` ou email autorizado. */
function isAdmin(req: Request): boolean {
  const headerToken = String(req.headers['x-admin-token'] || '');
  const auth = String(req.headers.authorization || '');
  if (ADMIN_TOKEN && (headerToken === ADMIN_TOKEN || auth === `Admin ${ADMIN_TOKEN}`)) return true;
  const user = userFromRequest(req);
  if (user && ADMIN_EMAILS.has(user.email)) return true;
  // Em desenvolvimento local, permite aprovar para testar o fluxo.
  if (!ADMIN_TOKEN && ADMIN_EMAILS.size === 0 && process.env.NODE_ENV !== 'production') {
    const ip = req.ip || '';
    return ip.includes('127.0.0.1') || ip.includes('::1') || ip.includes('localhost');
  }
  return false;
}

function requireAdmin(req: Request, res: Response): boolean {
  if (isAdmin(req)) return true;
  res.status(403).json({ error: 'Acesso reservado à administração.', code: 'admin_required' });
  return false;
}

// ---------- E-mail ----------
const outbox: { to: string; subject: string; html: string; ts: number }[] = [];

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!to) return false;

  if (RESEND_API_KEY) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, html }),
      });
      if (!r.ok) {
        console.warn('Falha ao enviar e-mail:', (await r.text()).slice(0, 200));
        outbox.push({ to, subject, html, ts: Date.now() });
        return false;
      }
      return true;
    } catch (e: any) {
      console.warn('Erro no envio de e-mail:', e?.message);
      outbox.push({ to, subject, html, ts: Date.now() });
      return false;
    }
  }

  outbox.push({ to, subject, html, ts: Date.now() });
  console.log(`[MAIL OUTBOX] → ${to} :: ${subject}`);
  return true;
}

function walletEmail(order: PaymentOrder, newBalanceBC: number): string {
  const d = new Date(order.createdAt).toLocaleString('pt-PT');
  return `
<!doctype html>
<html lang="pt">
<body style="margin:0;padding:24px;background:#0b1220;font-family:Segoe UI,Roboto,sans-serif;color:#e2e8f0">
  <div style="max-width:560px;margin:0 auto;background:#111c33;border:1px solid #1e3a5f;border-radius:18px;overflow:hidden">
    <div style="background:linear-gradient(135deg,#0891b2,#7c3aed);padding:26px 28px">
      <div style="font-size:24px;font-weight:800;color:#fff">🌍 Blue World</div>
      <div style="font-size:13px;color:#dbeafe;margin-top:4px">Confirmação de depósito · Carteira Blue Coin</div>
    </div>
    <div style="padding:26px 28px">
      <p style="font-size:15px;line-height:1.6;margin:0 0 18px">
        Olá <strong>${order.email}</strong>! Recebemos o seu pagamento e os seus
        <strong style="color:#38bdf8">Blue Coins</strong> já estão na sua carteira.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:9px 0;color:#94a3b8">Referência</td><td style="padding:9px 0;text-align:right;font-family:monospace">${order.reference}</td></tr>
        <tr><td style="padding:9px 0;color:#94a3b8">Método</td><td style="padding:9px 0;text-align:right;text-transform:uppercase">${order.method}</td></tr>
        <tr><td style="padding:9px 0;color:#94a3b8">Valor pago</td><td style="padding:9px 0;text-align:right">${order.amountMT.toFixed(2)} MT</td></tr>
        <tr><td style="padding:9px 0;color:#94a3b8">Taxa (5%)</td><td style="padding:9px 0;text-align:right;color:#f59e0b">− ${order.feeMT.toFixed(2)} MT</td></tr>
        <tr><td style="padding:9px 0;color:#94a3b8">Data</td><td style="padding:9px 0;text-align:right">${d}</td></tr>
        <tr style="border-top:1px solid #1e3a5f">
          <td style="padding:14px 0;font-weight:700">Blue Coins creditados</td>
          <td style="padding:14px 0;text-align:right;font-weight:800;font-size:19px;color:#38bdf8">+${order.amountBC.toLocaleString('pt-PT')} BC</td>
        </tr>
        <tr>
          <td style="padding:9px 0;color:#94a3b8">Novo saldo</td>
          <td style="padding:9px 0;text-align:right;font-family:monospace">${newBalanceBC.toLocaleString('pt-PT')} BC</td>
        </tr>
      </table>
      <div style="margin-top:22px;padding:16px;background:#0b1220;border:1px solid #1e3a5f;border-radius:12px;font-size:13px;color:#94a3b8">
        🆔 <strong style="color:#e2e8f0">Cidadão:</strong> ${order.citizenId}<br/>
        💡 Tudo o que faz dentro do Blue World vale Blue Coins. Use-os para
        construir, negociar e crescer.
      </div>
      <a href="${process.env.APP_URL || 'http://localhost:3000'}"
         style="display:block;margin-top:22px;text-align:center;padding:14px;background:linear-gradient(135deg,#0891b2,#7c3aed);color:#fff;text-decoration:none;border-radius:12px;font-weight:700;font-size:15px">
        Entrar no Blue World →
      </a>
    </div>
    <div style="padding:16px 28px;background:#0b1220;font-size:11px;color:#64748b;text-align:center">
      Blue World · MMO &amp; Mundo Económico e Social · Este e-mail não pode ser respondido.
    </div>
  </div>
</body>
</html>`;
}

// ---------- PayPal ----------
function paypalBase() {
  return PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

async function paypalAccessToken(): Promise<string | null> {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_SECRET) return null;
  try {
    const r = await fetch(`${paypalBase()}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!r.ok) {
      console.warn('[paypal] token falhou:', r.status);
      return null;
    }
    const d: any = await r.json();
    return d.access_token || null;
  } catch (err: any) {
    console.warn('[paypal] token erro:', err?.message);
    return null;
  }
}

function paypalAmountFromMT(amountMT: number) {
  const value = Math.max(0.01, amountMT / MT_PER_PAYPAL_UNIT);
  return { currency: PAYPAL_CURRENCY, value: value.toFixed(2), mtPerUnit: MT_PER_PAYPAL_UNIT };
}

async function paypalCreateOrder(order: PaymentOrder, token: string) {
  const amount = paypalAmountFromMT(order.amountMT);
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const r = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': order.id,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: order.id,
          custom_id: order.id,
          description: `Blue World — ${order.amountBC} Blue Coins`,
          amount: { currency_code: amount.currency, value: amount.value },
        },
      ],
      application_context: {
        brand_name: 'Blue World',
        user_action: 'PAY_NOW',
        return_url: `${appUrl}/?paypal=success&ref=${encodeURIComponent(order.reference)}`,
        cancel_url: `${appUrl}/?paypal=cancel&ref=${encodeURIComponent(order.reference)}`,
      },
    }),
  });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.warn('[paypal] criar ordem falhou:', data?.message || r.status);
    return null;
  }
  return {
    id: data?.id as string | undefined,
    status: data?.status as string | undefined,
    approveUrl: data?.links?.find((l: any) => l.rel === 'approve')?.href as string | undefined,
    amountUSD: Number(amount.value),
    currency: amount.currency,
  };
}

async function paypalCaptureOrder(paypalOrderId: string, token: string) {
  const r = await fetch(`${paypalBase()}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'PayPal-Request-Id': `capture-${paypalOrderId}`,
    },
  });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.warn('[paypal] captura falhou:', data?.message || r.status);
    return { ok: false, status: data?.status || 'FAILED', data };
  }
  return { ok: true, status: data?.status || 'COMPLETED', data };
}

async function paypalPayout(payout: PayoutRequest, token: string) {
  const value = (payout.netMT / MT_PER_PAYPAL_UNIT).toFixed(2);
  const body = {
    sender_batch_header: {
      sender_batch_id: payout.reference,
      email_subject: 'Blue World — o teu saque foi processado',
      email_message: `Enviámos ${payout.netMT.toFixed(2)} MT em Blue Coins convertidos para a tua conta PayPal.`,
    },
    items: [
      {
        recipient_type: 'EMAIL',
        amount: { value, currency: PAYPAL_CURRENCY },
        receiver: payout.destination,
        note: `Blue World saque ${payout.reference}`,
        sender_item_id: payout.id,
      },
    ],
  };
  const r = await fetch(`${paypalBase()}/v1/payments/payouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.warn('[paypal] payout falhou:', data?.message || r.status);
    return { ok: false, batchId: null, data };
  }
  return { ok: true, batchId: data?.batch_header?.payout_batch_id || null, data };
}

async function verifyPaypalWebhook(req: Request): Promise<boolean> {
  if (!PAYPAL_WEBHOOK_ID) {
    console.warn('[paypal] PAYPAL_WEBHOOK_ID ausente — webhook aceite sem verificação de assinatura.');
    return true;
  }
  const token = await paypalAccessToken();
  if (!token) return false;
  try {
    const r = await fetch(`${paypalBase()}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_algo: req.headers['paypal-auth-algo'],
        cert_url: req.headers['paypal-cert-url'],
        transmission_id: req.headers['paypal-transmission-id'],
        transmission_sig: req.headers['paypal-transmission-sig'],
        transmission_time: req.headers['paypal-transmission-time'],
        webhook_id: PAYPAL_WEBHOOK_ID,
        webhook_event: req.body,
      }),
    });
    const data: any = await r.json().catch(() => ({}));
    return data?.verification_status === 'SUCCESS';
  } catch (err: any) {
    console.warn('[paypal] verificação de webhook erro:', err?.message);
    return false;
  }
}

// ---------- Crédito / débito ----------
/**
 * Credita uma ordem exatamente uma vez. Usa transação SQLite para que o
 * estado da ordem e o saldo mudem juntos.
 */
async function creditOrder(order: PaymentOrder, providerData?: any): Promise<PaymentOrder> {
  ensureSchema();
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  let current: PaymentOrder | null = null;
  try {
    const row = db.prepare('SELECT * FROM payment_orders WHERE id = ?').get(order.id) as any;
    if (!row) {
      db.exec('ROLLBACK');
      return order;
    }
    current = rowToOrder(row);
    if (current.status === 'completed') {
      db.exec('ROLLBACK');
      return current;
    }

    const wallet = creditWallet(current.userId, current.citizenId, current.amountBC);
    const now = new Date().toISOString();
    const mergedProvider = { ...(current.providerData || {}), ...(providerData ? { provider: providerData } : {}) };
    db.prepare(`
      UPDATE payment_orders SET status = 'completed', confirmed_at = ?, provider_data = ?
      WHERE id = ? AND status != 'completed'
    `).run(now, JSON.stringify(mergedProvider), current.id);
    db.exec('COMMIT');

    current = { ...current, status: 'completed', confirmedAt: now, providerData: mergedProvider };

    try {
      updateUserGame(current.userId, {
        blueCoins: Math.round(wallet.blueCoins),
        reputation: Math.round(wallet.reputation),
      });
    } catch (err) {
      console.warn('[payments] atualizar conta:', (err as Error)?.message);
    }

    const sent = await sendEmail(
      current.email,
      `✅ Blue World — ${current.amountBC.toLocaleString('pt-PT')} Blue Coins creditados`,
      walletEmail(current, wallet.blueCoins)
    );
    current.emailSent = sent;
    saveOrder(current);
    console.log(
      `[PAGAMENTO] ${current.reference} confirmado: ${current.amountMT} MT → ${current.amountBC} BC (${current.method})`
    );
    return current;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    console.error('[payments] creditOrder falhou:', (err as Error)?.message);
    return current || order;
  }
}

async function refundPayout(payout: PayoutRequest, reason: string): Promise<PayoutRequest> {
  if (payout.status === 'rejected' || payout.status === 'paid') return payout;
  try {
    const wallet = creditWallet(payout.userId, payout.citizenId, payout.amountBC);
    try {
      updateUserGame(payout.userId, {
        blueCoins: Math.round(wallet.blueCoins),
        reputation: Math.round(wallet.reputation),
      });
    } catch {}
    payout.status = 'rejected';
    payout.processedAt = new Date().toISOString();
    payout.note = reason;
    savePayout(payout);
    console.log(`[SAQUE] ${payout.reference} rejeitado e reembolsado (${payout.amountBC} BC).`);
  } catch (err) {
    console.error('[payouts] reembolso falhou:', (err as Error)?.message);
  }
  return payout;
}

// ---------- Rotas de depósito ----------

/** Cria uma ordem de depósito. Requer sessão para creditar a carteira certa. */
export async function createPayment(req: Request, res: Response) {
  ensureSchema();
  const authUser = userFromRequest(req);
  if (!authUser) {
    return res.status(401).json({
      error: 'Entra na tua conta Blue World para depositar. Assim os Blue Coins ficam na tua carteira.',
      code: 'auth_required',
    });
  }

  const { method = 'blueworld', amountMT } = req.body || {};
  const amt = Number(amountMT);
  if (!Number.isFinite(amt) || amt < MIN_DEPOSIT_MT) {
    return res.status(400).json({ error: `Depósito mínimo: ${MIN_DEPOSIT_MT} MT`, min: MIN_DEPOSIT_MT });
  }
  if (amt > 1_000_000) {
    return res.status(400).json({ error: 'Depósito máximo: 1.000.000 MT por operação.' });
  }
  const m = (['paypal', 'bank', 'blueworld'] as PaymentMethod[]).includes(method)
    ? (method as PaymentMethod)
    : 'blueworld';

  const feeMT = amt * EXCHANGE_FEE;
  const netMT = amt - feeMT;
  const amountBC = mtToBC(amt);
  const reference = `BW-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`;
  const now = new Date().toISOString();

  let status: PaymentStatus = m === 'paypal' ? 'pending' : 'pending_review';
  let providerData: any = {};

  if (m === 'bank') {
    providerData = {
      bank: BANK_DETAILS,
      instructions: `Indique a referência ${reference} no descritivo da transferência. O depósito é confirmado pela administração após validação.`,
    };
  }

  if (m === 'blueworld') {
    providerData = {
      payUrl: `${BLUEWORLD_PAY_URL}/checkout?ref=${encodeURIComponent(reference)}&amt=${amt.toFixed(2)}&email=${encodeURIComponent(authUser.email)}`,
      wallets: [
        { id: 'mpesa', label: 'M-Pesa', hint: '84 / 85 xxx xxxx' },
        { id: 'emola', label: 'e-Mola', hint: '86 / 87 xxx xxxx' },
      ],
      instructions: 'Confirma o pagamento na tua carteira móvel. A administração valida e credita os BC.',
    };
  }

  const order: PaymentOrder = {
    id: randomUUID(),
    userId: authUser.id,
    citizenId: authUser.citizenId,
    email: authUser.email,
    method: m,
    amountMT: amt,
    feeMT,
    netMT,
    amountBC,
    status,
    reference,
    providerOrderId: null,
    providerData,
    createdAt: now,
    confirmedAt: null,
    emailSent: false,
  };

  if (m === 'paypal') {
    const token = await paypalAccessToken();
    if (!token) {
      return res.status(503).json({
        error: 'PayPal ainda não está configurado neste servidor. Usa transferência bancária ou Blue World Pay.',
        code: 'paypal_unavailable',
      });
    }
    const created = await paypalCreateOrder(order, token);
    if (!created?.id || !created.approveUrl) {
      return res.status(502).json({
        error: 'O PayPal não respondeu. Tenta novamente ou usa outro método.',
        code: 'paypal_create_failed',
      });
    }
    order.providerOrderId = created.id;
    order.providerData = {
      ...order.providerData,
      paypalOrderId: created.id,
      approveUrl: created.approveUrl,
      amountUSD: created.amountUSD,
      currency: created.currency,
    };
  }

  getDb()
    .prepare(`
      INSERT INTO payment_orders
        (id, user_id, citizen_id, email, method, amount_mt, fee_mt, net_mt, amount_bc,
         status, reference, provider_order_id, provider_data, created_at, confirmed_at, email_sent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0)
    `)
    .run(
      order.id,
      order.userId,
      order.citizenId,
      order.email,
      order.method,
      order.amountMT,
      order.feeMT,
      order.netMT,
      order.amountBC,
      order.status,
      order.reference,
      order.providerOrderId,
      JSON.stringify(order.providerData)
    );

  return res.json({ ok: true, order: publicOrder(order) });
}

/** Captura uma ordem PayPal aprovada (botão "Já paguei" / return_url). */
export async function capturePayment(req: Request, res: Response) {
  const authUser = userFromRequest(req);
  if (!authUser) return res.status(401).json({ error: 'Sessão necessária.', code: 'auth_required' });
  const reference = String(req.body?.reference || req.query?.reference || '');
  if (!reference) return res.status(400).json({ error: 'reference em falta.' });
  const order = findOrderByReference(reference);
  if (!order) return res.status(404).json({ error: 'Referência não encontrada.' });
  if (order.userId !== authUser.id && !isAdmin(req)) {
    return res.status(403).json({ error: 'Esta ordem pertence a outra conta.' });
  }
  if (order.status === 'completed') {
    return res.json({ ok: true, alreadyCompleted: true, order: publicOrder(order) });
  }
  if (order.method !== 'paypal' || !order.providerOrderId) {
    return res.status(400).json({ error: 'Esta ordem não é um pagamento PayPal.' });
  }
  const token = await paypalAccessToken();
  if (!token) return res.status(503).json({ error: 'PayPal indisponível neste servidor.' });

  const captured = await paypalCaptureOrder(order.providerOrderId, token);
  if (!captured.ok || captured.status !== 'COMPLETED') {
    if (captured.data?.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED') {
      const completed = await creditOrder(order, { alreadyCaptured: true });
      return res.json({ ok: true, order: publicOrder(completed) });
    }
    return res.status(402).json({
      error: 'O PayPal ainda não confirmou o pagamento. Tenta novamente dentro de instantes.',
      code: 'capture_failed',
      status: captured.status,
    });
  }

  const completed = await creditOrder(order, captured.data);
  return res.json({ ok: true, order: publicOrder(completed) });
}

/** Webhook PayPal v2 (e IPN legado). */
export async function paypalWebhook(req: Request, res: Response) {
  try {
    if (!(await verifyPaypalWebhook(req))) {
      return res.status(400).json({ error: 'assinatura inválida' });
    }
    const body = req.body || {};
    const eventType = String(body.event_type || body.eventType || '');
    const resource = body.resource || body;

    // IPN legado
    if (!eventType && typeof body.payment_status === 'string') {
      const ref = String(body.item_number || body.invoice || body.custom || '');
      const order = ref ? findOrderByReference(ref) : null;
      if (order && String(body.payment_status).toLowerCase() === 'completed') {
        await creditOrder(order, { ipn: body });
      }
      return res.status(200).send('IPN received');
    }

    const orderId = String(resource?.custom_id || resource?.invoice_id || '');
    const paypalOrderId = String(
      resource?.supplementary_data?.related_ids?.order_id || resource?.id || ''
    );
    let order = orderId ? findOrderById(orderId) : null;
    if (!order && paypalOrderId) order = findOrderByProviderId(paypalOrderId);
    if (!order) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      await creditOrder(order, { capture: resource });
    } else if (eventType === 'PAYMENT.CAPTURE.DENIED' || eventType === 'PAYMENT.CAPTURE.REVERSED') {
      if (order.status !== 'completed') {
        order.status = 'failed';
        order.providerData = { ...(order.providerData || {}), failure: resource };
        saveOrder(order);
      }
    } else if (eventType === 'CHECKOUT.ORDER.APPROVED') {
      // Aprovado ainda não é pago: mantém pendente até à captura.
      order.providerData = { ...(order.providerData || {}), approved: true };
      saveOrder(order);
    }

    return res.status(200).json({ ok: true });
  } catch (err: any) {
    console.warn('[paypal] webhook falhou:', err?.message);
    return res.status(500).json({ error: 'erro interno' });
  }
}

/** Confirmação manual (admin) — transferência bancária / Blue World Pay. */
export async function confirmPayment(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const reference = String(req.body?.reference || '');
  const order = findOrderByReference(reference);
  if (!order) return res.status(404).json({ error: 'Referência não encontrada.' });
  if (order.status === 'completed') {
    return res.json({ ok: true, alreadyCompleted: true, order: publicOrder(order) });
  }
  const completed = await creditOrder(order, {
    confirmedBy: 'admin',
    note: String(req.body?.note || '').slice(0, 300),
  });
  return res.json({ ok: true, order: publicOrder(completed) });
}

export async function paymentStatus(req: Request, res: Response) {
  const reference = String(req.params?.reference || '');
  const order = findOrderByReference(reference);
  if (!order) return res.status(404).json({ error: 'Referência não encontrada.' });
  return res.json({ ok: true, order: publicOrder(order) });
}

export async function myPayments(req: Request, res: Response) {
  const authUser = userFromRequest(req);
  if (!authUser) return res.status(401).json({ error: 'Sessão necessária.' });
  ensureSchema();
  const rows = getDb()
    .prepare('SELECT * FROM payment_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(authUser.id) as any[];
  return res.json({ ok: true, orders: rows.map(rowToOrder).map(publicOrder) });
}

export async function listPayments(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  ensureSchema();
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const limit = Math.max(1, Math.min(500, Number(req.query.limit) || 100));
  const rows = (
    status
      ? getDb()
          .prepare('SELECT * FROM payment_orders WHERE status = ? ORDER BY created_at DESC LIMIT ?')
          .all(status, limit)
      : getDb().prepare('SELECT * FROM payment_orders ORDER BY created_at DESC LIMIT ?').all(limit)
  ) as any[];
  return res.json({ ok: true, count: rows.length, payments: rows.map(rowToOrder).map(publicOrder) });
}

export async function paymentEmails(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  return res.json({ ok: true, count: outbox.length, emails: outbox.slice(-50) });
}

// ---------- Saques / payouts ----------

/** Cria um pedido de saque. Debita a carteira imediatamente (atómico). */
export async function requestPayout(req: Request, res: Response) {
  ensureSchema();
  const authUser = userFromRequest(req);
  if (!authUser) return res.status(401).json({ error: 'Entra na tua conta para pedir um saque.', code: 'auth_required' });

  const method: PayoutMethod = req.body?.method === 'bank' ? 'bank' : 'paypal';
  const amountBC = Math.round(Number(req.body?.amountBC) || 0);
  const destination = String(req.body?.destination || '').trim().slice(0, 200);
  const holder = String(req.body?.holder || authUser.name || '').trim().slice(0, 120);
  const bankName = String(req.body?.bankName || '').trim().slice(0, 120);
  const note = String(req.body?.note || '').trim().slice(0, 300);

  if (amountBC < MIN_PAYOUT_BC) {
    return res.status(400).json({
      error: `Saque mínimo: ${MIN_PAYOUT_BC} BC (${MIN_PAYOUT_BC / BLUE_COINS_PER_MT} MT).`,
      minBC: MIN_PAYOUT_BC,
    });
  }
  if (method === 'paypal' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
    return res.status(400).json({ error: 'Indica o email da tua conta PayPal.' });
  }
  if (method === 'bank' && (destination.length < 8 || holder.length < 2)) {
    return res.status(400).json({ error: 'Indica o IBAN e o titular da conta bancária.' });
  }

  // Garante que a carteira existe antes de debitar.
  ensureWallet(authUser.id, authUser.citizenId, Number(authUser.game?.blueCoins) || 0, Number(authUser.game?.reputation) || 0);
  const debit = debitWallet(authUser.id, amountBC);
  if (!debit.ok) {
    return res.status(debit.error === 'not_found' ? 404 : 402).json({ error: debit.message, code: debit.error });
  }

  const amountMT = amountBC / BLUE_COINS_PER_MT;
  const feeMT = amountMT * EXCHANGE_FEE;
  const netMT = amountMT - feeMT;
  const reference = `BWP-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`;
  const payout: PayoutRequest = {
    id: randomUUID(),
    userId: authUser.id,
    citizenId: authUser.citizenId,
    email: authUser.email,
    method,
    amountBC,
    amountMT,
    feeMT,
    netMT,
    status: 'pending',
    reference,
    destination,
    holder,
    bankName,
    providerBatchId: null,
    note,
    createdAt: new Date().toISOString(),
    processedAt: null,
  };

  try {
    getDb()
      .prepare(`
        INSERT INTO payout_requests
          (id, user_id, citizen_id, email, method, amount_bc, amount_mt, fee_mt, net_mt,
           status, reference, destination, holder, bank_name, provider_batch_id, note, created_at, processed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)
      `)
      .run(
        payout.id,
        payout.userId,
        payout.citizenId,
        payout.email,
        payout.method,
        payout.amountBC,
        payout.amountMT,
        payout.feeMT,
        payout.netMT,
        payout.status,
        payout.reference,
        payout.destination,
        payout.holder,
        payout.bankName,
        payout.note,
        payout.createdAt
      );
  } catch (err) {
    // Reembolsa se o registo falhar.
    try {
      creditWallet(authUser.id, authUser.citizenId, amountBC);
    } catch {}
    console.error('[payouts] registo falhou:', (err as Error)?.message);
    return res.status(500).json({ error: 'Não foi possível registar o saque.' });
  }

  // Sincroniza a conta com o saldo já debitado.
  try {
    const wallet = getWallet(authUser.id);
    if (wallet) updateUserGame(authUser.id, { blueCoins: Math.round(wallet.blueCoins), reputation: Math.round(wallet.reputation) });
  } catch {}

  // PayPal Payouts automático, se estiver ativado.
  if (method === 'paypal' && PAYPAL_PAYOUTS_ENABLED) {
    const token = await paypalAccessToken();
    if (token) {
      const result = await paypalPayout(payout, token);
      if (result.ok) {
        payout.status = 'paid';
        payout.providerBatchId = result.batchId;
        payout.processedAt = new Date().toISOString();
        savePayout(payout);
        console.log(`[SAQUE] ${payout.reference} pago via PayPal (${payout.netMT.toFixed(2)} MT).`);
      } else {
        payout.status = 'pending';
        payout.note = `${payout.note} | PayPal falhou: ${String(result.data?.message || 'erro').slice(0, 160)}`;
        savePayout(payout);
      }
    }
  }

  return res.json({
    ok: true,
    payout: publicPayout(payout),
    wallet: getWallet(authUser.id),
    message:
      payout.status === 'paid'
        ? 'Saque enviado para o PayPal.'
        : method === 'bank'
          ? 'Pedido registado. A administração processa a transferência bancária.'
          : 'Pedido registado. O PayPal será processado após aprovação.',
  });
}

export async function myPayouts(req: Request, res: Response) {
  const authUser = userFromRequest(req);
  if (!authUser) return res.status(401).json({ error: 'Sessão necessária.' });
  ensureSchema();
  const rows = getDb()
    .prepare('SELECT * FROM payout_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(authUser.id) as any[];
  return res.json({ ok: true, payouts: rows.map(rowToPayout).map(publicPayout) });
}

export async function listPayouts(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  ensureSchema();
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const limit = Math.max(1, Math.min(500, Number(req.query.limit) || 100));
  const rows = (
    status
      ? getDb()
          .prepare('SELECT * FROM payout_requests WHERE status = ? ORDER BY created_at DESC LIMIT ?')
          .all(status, limit)
      : getDb().prepare('SELECT * FROM payout_requests ORDER BY created_at DESC LIMIT ?').all(limit)
  ) as any[];
  return res.json({ ok: true, count: rows.length, payouts: rows.map(rowToPayout).map(publicPayout) });
}

/** Aprova um saque: envia PayPal (se aplicável) ou marca transferência manual como paga. */
export async function approvePayout(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const payout = findPayoutById(String(req.params?.id || ''));
  if (!payout) return res.status(404).json({ error: 'Saque não encontrado.' });
  if (payout.status === 'paid') return res.json({ ok: true, alreadyPaid: true, payout: publicPayout(payout) });
  if (payout.status === 'rejected') return res.status(409).json({ error: 'Este saque já foi rejeitado.' });

  if (payout.method === 'paypal') {
    const token = await paypalAccessToken();
    if (!token) return res.status(503).json({ error: 'PayPal não está configurado no servidor.' });
    payout.status = 'processing';
    savePayout(payout);
    const result = await paypalPayout(payout, token);
    if (!result.ok) {
      payout.status = 'pending';
      payout.note = `${payout.note} | Aprovação falhou: ${String(result.data?.message || 'erro').slice(0, 160)}`;
      savePayout(payout);
      return res.status(502).json({ error: 'O PayPal recusou o payout.', payout: publicPayout(payout) });
    }
    payout.status = 'paid';
    payout.providerBatchId = result.batchId;
    payout.processedAt = new Date().toISOString();
    savePayout(payout);
    return res.json({ ok: true, payout: publicPayout(payout) });
  }

  payout.status = 'paid';
  payout.processedAt = new Date().toISOString();
  payout.note = `${payout.note} | Transferência bancária confirmada por admin.`;
  savePayout(payout);
  return res.json({ ok: true, payout: publicPayout(payout) });
}

/** Rejeita um saque e devolve os BC à carteira. */
export async function rejectPayout(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const payout = findPayoutById(String(req.params?.id || ''));
  if (!payout) return res.status(404).json({ error: 'Saque não encontrado.' });
  if (payout.status === 'paid') return res.status(409).json({ error: 'Este saque já foi pago.' });
  const reason = String(req.body?.reason || 'Rejeitado pela administração.').slice(0, 300);
  const refunded = await refundPayout(payout, reason);
  return res.json({ ok: true, payout: publicPayout(refunded) });
}

// Exporta helpers para a economia / testes.
export const paymentConfig = {
  blueCoinsPerMT: BLUE_COINS_PER_MT,
  feePct: EXCHANGE_FEE * 100,
  minDepositMT: MIN_DEPOSIT_MT,
  minPayoutBC: MIN_PAYOUT_BC,
  paypalEnabled: Boolean(PAYPAL_CLIENT_ID && PAYPAL_SECRET),
  paypalEnv: PAYPAL_ENV,
  paypalPayoutsEnabled: PAYPAL_PAYOUTS_ENABLED,
  paypalCurrency: PAYPAL_CURRENCY,
  mtPerPaypalUnit: MT_PER_PAYPAL_UNIT,
  bank: BANK_DETAILS,
};
