/**
 * DepositModal — Depósito de dinheiro real em Blue Coins.
 *
 * Métodos:
 *   💳 PayPal        → checkout do PayPal; o webhook/captura credita a carteira
 *   🏦 Banco         → transferência com referência; confirmação administrativa
 *   📱 Blue World Pay→ M-Pesa / e-Mola via QR/USSD
 *
 * O crédito é sempre feito pelo servidor. O modal apenas relê a carteira
 * autoritativa quando a ordem fica concluída.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { MIN_DEPOSIT_MT, BASE_EXCHANGE_RATE, EXCHANGE_FEE } from '../config/economy';
import { paymentsApi, type PaymentOrder } from '../utils/paymentsApi';
import { sound } from '../utils/audio';

type Method = 'paypal' | 'bank' | 'blueworld';

const METHODS: { id: Method; label: string; icon: string; accent: string; hint: string }[] = [
  {
    id: 'paypal',
    label: 'PayPal',
    icon: '💳',
    accent: 'border-cyan-500/60 bg-cyan-950/60 text-cyan-300',
    hint: 'Paga com PayPal. Os BC entram após a confirmação do PayPal.',
  },
  {
    id: 'bank',
    label: 'Banco',
    icon: '🏦',
    accent: 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300',
    hint: 'Transferência bancária com referência. A administração valida.',
  },
  {
    id: 'blueworld',
    label: 'Blue World Pay',
    icon: '📱',
    accent: 'border-violet-500/60 bg-violet-950/60 text-violet-300',
    hint: 'M-Pesa ou e-Mola. A administração valida o pagamento.',
  },
];

export function DepositModal({ onClose }: { onClose: () => void }) {
  const { player, refreshWallet, authToken, authUser }: any = useGame();
  const [method, setMethod] = useState<Method>('paypal');
  const [amount, setAmount] = useState('100');
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const pollRef = useRef<number | undefined>(undefined);

  const amt = Number(amount) || 0;
  const fee = amt * EXCHANGE_FEE;
  const bc = Math.round(amt * BASE_EXCHANGE_RATE * (1 - EXCHANGE_FEE));
  const valid = amt >= MIN_DEPOSIT_MT && !!authToken;

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const markCompleted = async () => {
    if (pollRef.current) clearInterval(pollRef.current);
    setOrder((o) => (o ? { ...o, status: 'completed' } : o));
    await refreshWallet?.();
    sound.playCoin();
  };

  const submit = async () => {
    if (!authToken) {
      setError('Entra na tua conta Blue World para depositar. Assim os BC ficam na tua carteira.');
      return;
    }
    if (!valid) {
      setError(`Introduz um valor a partir de ${MIN_DEPOSIT_MT} MT.`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await paymentsApi.create(authToken, { method, amountMT: amt });
      setOrder(res.order);
      sound.playChime();
      startPolling(res.order.reference);
    } catch (err: any) {
      setError(err?.message || 'Não foi possível criar o pagamento.');
    }
    setLoading(false);
  };

  /** Vigia o estado da ordem até ficar 'completed'. */
  const startPolling = (reference: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      try {
        const res = await paymentsApi.status(reference);
        if (res?.order?.status === 'completed') {
          setOrder(res.order);
          await markCompleted();
        } else if (res?.order) {
          setOrder((prev) => (prev ? { ...prev, ...res.order } : res.order));
        }
      } catch {}
    }, 4000);
  };

  const confirmPaypal = async () => {
    if (!order || !authToken) return;
    setConfirming(true);
    setError('');
    try {
      const res = await paymentsApi.capture(authToken, order.reference);
      if (res?.order) {
        setOrder(res.order);
        if (res.order.status === 'completed') await markCompleted();
      }
    } catch (err: any) {
      setError(err?.message || 'O PayPal ainda não confirmou. Tenta novamente.');
    }
    setConfirming(false);
  };

  const copy = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(''), 1800);
    } catch {}
  };

  const done = order?.status === 'completed';
  const pendingReview = order?.status === 'pending_review';

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg bg-slate-900 border border-cyan-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <div>
            <h2 className="text-base sm:text-lg font-black text-cyan-300">💰 Depositar Dinheiro Real</h2>
            <p className="text-[10px] text-slate-400 mt-0.5">Meticais (MT) → Blue Coins (BC) · crédito confirmado pelo servidor</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">✕</button>
        </div>

        <div className="p-5 sm:p-6">
          {done ? (
            <div className="text-center py-4">
              <div className="text-6xl mb-3 animate-bounce">✅</div>
              <h3 className="text-lg font-black text-emerald-300 mb-1">Depósito Confirmado!</h3>
              <p className="text-sm text-slate-300 mb-4">
                <span className="font-mono text-cyan-300 text-lg">+{order?.amountBC?.toLocaleString('pt-PT')} BC</span>
                <br /> creditados na tua carteira.
              </p>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-left space-y-1 mb-4">
                <div className="flex justify-between"><span className="text-slate-400">Referência</span><span className="font-mono">{order?.reference}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Método</span><span className="uppercase">{order?.method}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Saldo BC</span><span className="text-cyan-300 font-mono">{player?.blueCoins?.toLocaleString('pt-PT')} BC</span></div>
                <div className="text-[10px] text-emerald-400 pt-1">✉️ Resumo enviado para {authUser?.email || order?.email}.</div>
              </div>
              <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm transition">
                Voltar ao jogo
              </button>
            </div>
          ) : order ? (
            <div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs mb-4 space-y-1">
                <div className="flex justify-between"><span className="text-slate-400">Referência</span><span className="font-mono text-cyan-300">{order.reference}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Valor</span><span className="font-mono">{order.amountMT.toFixed(2)} MT</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Recebe</span><span className="font-mono text-emerald-300">+{order.amountBC.toLocaleString('pt-PT')} BC</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Estado</span><span className={`font-bold ${pendingReview ? 'text-amber-300' : 'text-cyan-300'}`}>{pendingReview ? 'Aguarda validação' : 'Pendente'}</span></div>
              </div>

              {order.method === 'paypal' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    Conclui o pagamento no PayPal. Assim que o PayPal confirmar, os Blue Coins entram automaticamente
                    na tua carteira.
                  </p>
                  {order.approveUrl && (
                    <a
                      href={order.approveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full py-3 rounded-xl bg-[#0070ba] hover:bg-[#005ea6] text-white font-bold text-sm text-center transition"
                    >
                      💳 Pagar {order.amountMT.toFixed(2)} MT no PayPal
                    </a>
                  )}
                  {order.amountUSD ? (
                    <p className="text-[10px] text-slate-500 text-center">
                      O PayPal cobra ≈ {order.amountUSD.toFixed(2)} {order.currency || 'USD'} (câmbio oficial).
                    </p>
                  ) : null}
                  <button
                    onClick={confirmPaypal}
                    disabled={confirming}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white text-xs font-black transition"
                  >
                    {confirming ? '⏳ A confirmar…' : '✓ Já paguei — confirmar agora'}
                  </button>
                </div>
              )}

              {order.method === 'bank' && order.bank && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">{order.instructions || 'Indica a referência na descrição da transferência.'}</p>
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1.5">
                    <div className="flex justify-between"><span className="text-slate-400">Banco</span><span>{order.bank.banco}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Titular</span><span>{order.bank.titular}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">IBAN</span><span className="font-mono">{order.bank.iban}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">SWIFT</span><span className="font-mono">{order.bank.swift}</span></div>
                  </div>
                  <button onClick={() => copy(order.bank!.iban, 'iban')} className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition">
                    {copied === 'iban' ? '✓ IBAN copiado' : 'Copiar IBAN'}
                  </button>
                </div>
              )}

              {order.method === 'blueworld' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">{order.instructions || 'Confirma o pagamento na tua carteira móvel.'}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(order.wallets || [
                      { id: 'mpesa', label: '📱 M-Pesa', hint: '84 / 85 xxx xxxx' },
                      { id: 'emola', label: '🏦 e-Mola', hint: '86 / 87 xxx xxxx' },
                    ]).map((w) => (
                      <div key={w.id} className="p-3 rounded-xl border border-slate-700 bg-slate-950/50">
                        <div className="font-bold text-xs text-slate-100">{w.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{w.hint}</div>
                      </div>
                    ))}
                  </div>
                  {order.payUrl && (
                    <a href={order.payUrl} target="_blank" rel="noreferrer" className="block w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm text-center transition">
                      📱 Abrir Blue World Pay
                    </a>
                  )}
                </div>
              )}

              <button onClick={() => copy(order.reference, 'ref')} className="mt-3 w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition">
                {copied === 'ref' ? '✓ Referência copiada' : 'Copiar referência'}
              </button>

              <div className={`mt-3 p-3 rounded-xl border text-[11px] ${pendingReview ? 'bg-amber-950/40 border-amber-500/30 text-amber-200' : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200'}`}>
                {pendingReview
                  ? '⏳ Pagamento registado. A administração valida a transferência e credita os BC. Podes fechar — a confirmação continua no servidor.'
                  : '⏳ Aguardando confirmação do PayPal. Esta janela verifica automaticamente a cada 4 segundos.'}
              </div>
              <button onClick={onClose} className="mt-2 w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition">
                Fechar (a confirmação continua em segundo plano)
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {!authToken && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200">
                  🔐 Entra na tua conta Blue World para depositar. Os Blue Coins ficam guardados na tua carteira.
                </div>
              )}

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-bold">Valor a depositar (MT)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-lg font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
                    placeholder={String(MIN_DEPOSIT_MT)}
                  />
                  <span className="px-4 py-3 rounded-xl bg-slate-800 text-sm font-bold text-slate-300 flex items-center">MT</span>
                </div>
                <div className="flex gap-1.5 mt-2">
                  {[50, 100, 500, 1000, 5000].map((v) => (
                    <button key={v} onClick={() => setAmount(String(v))} className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 transition">
                      {v} MT
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%)</span><span className="text-amber-300">− {fee.toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebes</span><span className="text-cyan-300 font-mono text-base">{bc.toLocaleString('pt-PT')} BC</span></div>
              </div>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-bold">✉️ E-mail da conta</label>
                <input
                  type="email"
                  value={authUser?.email || player?.email || ''}
                  readOnly
                  placeholder="Entra na conta para continuar"
                  className="w-full bg-slate-950/60 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-400 focus:outline-none"
                />
                <p className="text-[10px] text-slate-500 mt-1">A confirmação e o resumo da carteira são enviados para este endereço.</p>
              </div>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-bold">Método de pagamento</label>
                <div className="grid grid-cols-3 gap-2">
                  {METHODS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setMethod(m.id)}
                      className={`p-3 rounded-xl border-2 font-bold text-xs transition active:scale-95 ${
                        method === m.id ? m.accent : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-lg mb-1">{m.icon}</div>
                      {m.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 mt-2">{METHODS.find((m) => m.id === method)?.hint}</p>
              </div>

              {error && <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">{error}</div>}

              <button
                onClick={submit}
                disabled={!valid || loading}
                className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black text-sm transition active:scale-[0.98] shadow-lg shadow-cyan-600/20"
              >
                {loading ? '⏳ A processar...' : `💰 Depositar ${amt > 0 ? amt.toFixed(2) : '0'} MT`}
              </button>

              <p className="text-[10px] text-slate-600 text-center leading-relaxed">
                Depósito mínimo {MIN_DEPOSIT_MT} MT · taxa de câmbio 5% · os BC só são creditados após confirmação do pagamento.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
