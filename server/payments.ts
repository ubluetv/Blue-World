/**
 * payments — Motor de pagamentos do Blue World (lado do servidor).
 *
 * Métodos suportados:
 *   • paypal     → PayPal (IPN/webhook + e-mail de confirmação para a carteira)
 *   • bank       → Transferência bancária (referência + confirmação manual)
 *   • blueworld  → Blue World Pay (M-Pesa / e-Mola — QR / USSD push)
 *
 * Ao receber confirmação, os Blue Coins são creditados na carteira do cidadão
 * e o utilizador recebe um e-mail com o resumo da carteira.
 */

import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

// ---------- Configuração ----------
const BLUE_COINS_PER_MT = 10;
const EXCHANGE_FEE = 0.05;
const MIN_DEPOSIT_MT = 20;

const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID || '';
const PAYPAL_SECRET = process.env.PAYPAL_SECRET || '';
const PAYPAL_ENV = process.env.PAYPAL_ENV || 'sandbox';
const PAYPAL_WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID || '';

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const MAIL_FROM = process.env.MAIL_FROM || 'Blue World <no-reply@blueworld.game>';
const BLUEWORLD_PAY_URL = process.env.BLUEWORLD_PAY_URL || 'https://pay.blueworld.game';
const BANK_DETAILS = {
  banco: process.env.BANK_NAME || 'Banco Blue World',
  titular: process.env.BANK_ACCOUNT_NAME || 'Bluewhite Corporation',
  iban: process.env.BANK_IBAN || 'MO00 0000 0000 0000 0000 0',
  swift: process.env.BANK_SWIFT || 'BLUEWMOM',
};

export type PaymentMethod = 'paypal' | 'bank' | 'blueworld';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'expired';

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
  createdAt: number;
  confirmedAt?: number;
  emailSent?: boolean;
  providerData?: any;
};

/** Carteiras em memória (substituir por Firestore em produção) */
const orders = new Map<string, PaymentOrder>();

// ---------- Utilitários ----------
export function mtToBC(amountMT: number): number {
  return Math.round(amountMT * BLUE_COINS_PER_MT * (1 - EXCHANGE_FEE));
}

/**
 * Envia e-mail (transporte plugável).
 * Usa a API do Resend se RESEND_API_KEY existir; caso contrário regista o
 * conteúdo no console e guarda-o para inspeção em /api/payments/emails.
 */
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

  // Sem chave de e-mail: fica em memória (visível no painel admin)
  outbox.push({ to, subject, html, ts: Date.now() });
  console.log(`[MAIL OUTBOX] → ${to} :: ${subject}`);
  return true;
}

/** Template do e-mail de confirmação da carteira Blue World */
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
      Blue World · MMO & Simulador Econômico e Social · Este e-mail não pode ser respondido.
    </div>
  </div>
</body>
</html>`;
}

// ---------- PayPal ----------
async function paypalAccessToken(): Promise<string | null> {
  if (!PAYPAL_CLIENT_ID || !PAYPAL_SECRET) return null;
  const base = PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  try {
    const r = await fetch(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!r.ok) return null;
    const d: any = await r.json();
    return d.access_token || null;
  } catch {
    return null;
  }
}

// ---------- Rotas ----------

/** Cria uma ordem de depósito */
export async function createPayment(req: Request, res: Response) {
  const { userId = 'anon', citizenId = 'BW-NEW-CITIZEN', email = '', method = 'blueworld', amountMT } = req.body || {};

  const amt = Number(amountMT);
  if (!Number.isFinite(amt) || amt < MIN_DEPOSIT_MT) {
    return res.status(400).json({
      error: `Depósito mínimo: ${MIN_DEPOSIT_MT} MT`,
      min: MIN_DEPOSIT_MT,
    });
  }
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Email válido é obrigatório para receber a carteira.' });
  }
  const m = (['paypal', 'bank', 'blueworld'] as PaymentMethod[]).includes(method)
    ? (method as PaymentMethod)
    : 'blueworld';

  const feeMT = amt * EXCHANGE_FEE;
  const netMT = amt - feeMT;
  const amountBC = mtToBC(amt);
  const reference = `BW-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`;

  const order: PaymentOrder = {
    id: randomUUID(),
    userId,
    citizenId,
    email,
    method: m,
    amountMT: amt,
    feeMT,
    netMT,
    amountBC,
    status: 'pending',
    reference,
    createdAt: Date.now(),
  };
  orders.set(order.id, order);

  // ---- PayPal: cria a ordem na API do PayPal ----
  if (m === 'paypal') {
    const token = await paypalAccessToken();
    if (token) {
      const base = PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
      try {
        const r = await fetch(`${base}/v2/checkout/orders`, {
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
                description: `Blue World — ${amountBC} Blue Coins`,
                amount: { currency_code: 'USD', value: amt.toFixed(2) },
              },
            ],
            application_context: {
              brand_name: 'Blue World',
              user_action: 'PAY_NOW',
              return_url: `${process.env.APP_URL || 'http://localhost:3000'}/?paypal=success&ref=${order.reference}`,
              cancel_url: `${process.env.APP_URL || 'http://localhost:3000'}/?paypal=cancel`,
            },
          }),
        });
        const d: any = await r.json();
        order.providerData = { paypalOrderId: d?.id, status: d?.status };
        const approve = d?.links?.find((l: any) => l.rel === 'approve')?.href;
        if (approve) order.providerData.approveUrl = approve;
      } catch (e: any) {
        console.warn('PayPal order falhou:', e?.message);
      }
    } else {
      console.warn('PayPal sem credenciais — a usar modo de simulação.');
      order.providerData = {
        simulated: true,
        approveUrl: `${process.env.APP_URL || 'http://localhost:3000'}/?paypal=sim&ref=${order.reference}`,
      };
    }
  }

  // ---- Banco: dados para transferência manual ----
  if (m === 'bank') {
    order.providerData = { bank: BANK_DETAILS, instructions: `Indique a referência ${order.reference} no descritivo da transferência.` };
  }

  // ---- Blue World Pay (M-Pesa / e-Mola) ----
  if (m === 'blueworld') {
    order.providerData = {
      payUrl: `${BLUEWORLD_PAY_URL}/checkout?ref=${order.reference}&amt=${amt.toFixed(2)}&email=${encodeURIComponent(email)}`,
      wallets: [
        { id: 'mpesa', label: 'M-Pesa', hint: '84 / 85 xxx xxxx' },
        { id: 'emola', label: 'e-Mola', hint: '86 / 87 xxx xxxx' },
      ],
    };
  }

  return res.json({
    ok: true,
    order: {
      id: order.id,
      reference: order.reference,
      method: order.method,
      amountMT: order.amountMT,
      feeMT: order.feeMT,
      amountBC: order.amountBC,
      status: order.status,
      email: order.email,
      ...order.providerData,
    },
  });
}

/**
 * Webhook do PayPal (IPN v1 / Webhook v2).
 * Recebe a notificação, credita BC e envia o e-mail da carteira.
 */
export async function paypalWebhook(req: Request, res: Response) {
  try {
    const body = req.body || {};
    // Formato Webhook v2 (JSON)
    const eventType = body.event_type || body.eventType;
    const resource = body.resource || body;

    const orderId: string | undefined =
      resource?.custom_id || resource?.purchase_units?.[0]?.custom_id || resource?.invoice_id;
    const payerEmail: string | undefined = resource?.payer?.email_address || resource?.payer_email;

    // Formato IPN v1 (form-urlencoded)
    if (!orderId && typeof body.payment_status === 'string') {
      const ref = body.item_number || body.invoice || body.custom;
      const found = [...orders.values()].find((o) => o.reference === ref);
      if (found) {
        await creditOrder(found.id, payerEmail || found.email, body);
        return res.status(200).send('IPN received');
      }
    }

    if (!orderId) {
      console.warn('Webhook PayPal sem order id:', eventType);
      return res.status(200).json({ ok: true, ignored: true });
    }

    const order = orders.get(orderId) || [...orders.values()].find((o) => o.reference === orderId);
    if (!order) {
      console.warn('Webhook PayPal: ordem desconhecida', orderId);
      return res.status(200).json({ ok: true, ignored: true });
    }

    const completed =
      eventType === 'CHECKOUT.ORDER.APPROVED' ||
      eventType === 'PAYMENT.CAPTURE.COMPLETED' ||
      body.payment_status === 'Completed';

    if (completed) {
      await creditOrder(order.id, payerEmail || order.email, resource);
    }

    return res.status(200).json({ ok: true, credited: completed });
  } catch (err: any) {
    console.warn('Webhook PayPal falhou:', err?.message);
    return res.status(500).json({ error: 'erro interno' });
  }
}

/**
 * Confirmação manual (transferência bancária ou Blue World Pay aprovado).
 */
export async function confirmPayment(req: Request, res: Response) {
  const { reference, email, newBalanceBC = 0 } = req.body || {};
  const order = [...orders.values()].find((o) => o.reference === reference);
  if (!order) return res.status(404).json({ error: 'Referência não encontrada' });
  if (order.status === 'completed') {
    return res.json({ ok: true, alreadyCompleted: true, order: publicOrder(order) });
  }
  await creditOrder(order.id, email || order.email, null);
  return res.json({ ok: true, order: publicOrder(order) });
}

/** Estado de uma ordem */
export async function paymentStatus(req: Request, res: Response) {
  const { reference } = req.params || {};
  const order = [...orders.values()].find((o) => o.reference === reference);
  if (!order) return res.status(404).json({ error: 'Referência não encontrada' });
  return res.json({ ok: true, order: publicOrder(order) });
}

/** Caixa de saída de e-mails (admin) */
export async function paymentEmails(_req: Request, res: Response) {
  return res.json({ ok: true, count: outbox.length, emails: outbox.slice(-50) });
}

function publicOrder(o: PaymentOrder) {
  return {
    id: o.id,
    reference: o.reference,
    method: o.method,
    amountMT: o.amountMT,
    feeMT: o.feeMT,
    amountBC: o.amountBC,
    status: o.status,
    createdAt: o.createdAt,
    confirmedAt: o.confirmedAt,
    emailSent: o.emailSent,
    email: o.email,
  };
}

/**
 * Credita a ordem: marca como concluída e envia o e-mail da carteira.
 * O credit no Firestore é feito pelo cliente (via /api/blue-mind style API
 * ou pela sync do GameContext) — aqui devolvemos o valor a creditar.
 */
async function creditOrder(orderId: string, email: string, providerData: any) {
  const order = orders.get(orderId);
  if (!order || order.status === 'completed') return order;

  order.status = 'completed';
  order.confirmedAt = Date.now();
  if (providerData) order.providerData = { ...(order.providerData || {}), provider: providerData };

  const sent = await sendEmail(
    email,
    `✅ Blue World — ${order.amountBC.toLocaleString('pt-PT')} Blue Coins creditados`,
    walletEmail(order, order.amountBC)
  );
  order.emailSent = sent;

  console.log(`[PAGAMENTO] ${order.reference} confirmado: ${order.amountMT} MT → ${order.amountBC} BC (e-mail: ${sent ? 'enviado' : 'em fila'})`);
  return order;
}

/** Lista de pagamentos (admin) */
export async function listPayments(_req: Request, res: Response) {
  return res.json({
    ok: true,
    count: orders.size,
    payments: [...orders.values()].map(publicOrder),
  });
}
