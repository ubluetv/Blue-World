/**
 * DepositModal — Depósito de dinheiro real em Blue Coins.
 *
 * Métodos:
 *   💳 PayPal        → checkout do PayPal; a carteira é enviada por e-mail
 *   🏦 Banco         → transferência com referência; confirmação manual
 *   📱 Blue World Pay→ M-Pesa / e-Mola via QR/USH
 *
 * Ao confirmar, o servidor credita BC e envia o e-mail da carteira ao utilizador.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { MIN_DEPOSIT_MT, BASE_EXCHANGE_RATE, EXCHANGE_FEE } from '../config/economy';
import { apiUrl } from '../config/server';
import { sound } from '../utils/audio';

type Method = 'paypal' | 'bank' | 'blueworld';

const METHODS: { id: Method; label: string; icon: string; accent: string; hint: string }[] = [
  {
    id: 'paypal',
    label: 'PayPal',
    icon: '💳',
    accent: 'border-cyan-500/60 bg-cyan-950/60 text-cyan-300',
    hint: 'Paga com PayPal. Recebes a carteira por e-mail.',
  },
  {
    id: 'bank',
    label: 'Banco',
    icon: '🏦',
    accent: 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300',
    hint: 'Transferência bancária. Usamos a referência indicada.',
  },
  {
    id: 'blueworld',
    label: 'Blue World Pay',
    icon: '📱',
    accent: 'border-violet-500/60 bg-violet-950/60 text-violet-300',
    hint: 'M-Pesa ou e-Mola direto no telemóvel.',
  },
];

type Order = {
  id: string;
  reference: string;
  method: Method;
  amountMT: number;
  feeMT: number;
  amountBC: number;
  status: string;
  email: string;
  approveUrl?: string;
  payUrl?: string;
  bank?: { banco: string; titular: string; iban: string; swift: string };
  instructions?: string;
};

export function DepositModal({ onClose }: { onClose: () => void }) {
  const { player, depositMT }: any = useGame();
  const [method, setMethod] = useState<Method>('paypal');
  const [amount, setAmount] = useState('100');
  const [email, setEmail] = useState(player?.email || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const pollRef = useRef<number | undefined>(undefined);

  const amt = Number(amount) || 0;
  const fee = amt * EXCHANGE_FEE;
  const bc = Math.round(amt * BASE_EXCHANGE_RATE * (1 - EXCHANGE_FEE));
  const valid = amt >= MIN_DEPOSIT_MT && /^\S+@\S+\.\S+$/.test(email);

  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  const submit = async () => {
    if (!valid) { setError('Introduz um valor válido e um e-mail para receber a carteira.'); return; }
    setLoading(true);
    setError('');
    try {
      const r = await fetch(apiUrl('/api/payments/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: player?.id || 'anon',
          citizenId: player?.citizenId || 'BW-NEW-cidadão',
          email,
          method,
          amountMT: amt,
        }),
      });
      const d = await r.json();
      if (!r.ok) { setError(d.error || 'Não foi possível criar o pagamento.'); setLoading(false); return; }
      setOrder(d.order);
      sound.playChime();
      startPolling(d.order.reference);
    } catch (err: any) {
      setError('Erro de rede: ' + (err?.message || 'tente novamente'));
    }
    setLoading(false);
  };

  /** Fica a ver o estado da ordem até ficar 'completed' */
  const startPolling = (reference: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = window.setInterval(async () => {
      try {
        const r = await fetch(apiUrl(`/api/payments/status/${reference}`));
        const d = await r.json();
        if (d?.order?.status === 'completed') {
          if (pollRef.current) clearInterval(pollRef.current);
          setOrder((o) => (o ? { ...o, status: 'completed' } : o));
          depositMT(d.order.amountMT);
          sound.playCoin();
        }
      } catch {}
    }, 4000);
  };

  const copy = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(''), 1800);
    } catch {}
  };

  const done = order?.status === 'completed';

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg bg-slate-900 border border-cyan-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur z-10">
          <div>
            <h2 className="text-base sm:text-lg font-black text-cyan-300">💰 Depositar Dinheiro Real</h2>
            <p className="text-[10px] text-slate-400 mt-0.5">Meticais (MT) → Blue Coins (BC)</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">✕</button>
        </div>

        <div className="p-5 sm:p-6">
          {done ? (
            /* ---------- SUCESSO ---------- */
            <div className="text-center py-4">
              <div className="text-6xl mb-3 animate-bounce">✅</div>
              <h3 className="text-lg font-black text-emerald-300 mb-1">Depósito Confirmado!</h3>
              <p className="text-sm text-slate-300 mb-4">
                <span className="font-mono text-cyan-300 text-lg">+{order?.amountBC?.toLocaleString('pt-PT')} BC</span>
                <br /> creditados na sua carteira.
              </p>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-left space-y-1 mb-4">
                <div className="flex justify-between"><span className="text-slate-400">Referência</span><span className="font-mono">{order?.reference}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">E-mail da carteira</span><span className="text-cyan-300">{order?.email}</span></div>
                <div className="text-[10px] text-emerald-400 pt-1">
                  ✉️ Enviámos o resumo da carteira para o seu e-mail.
                </div>
              </div>
              <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm transition">
                Voltar ao jogo
              </button>
            </div>
          ) : order ? (
            /* ---------- INSTRUÇÕES DE PAGAMENTO ---------- */
            <div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs mb-4">
                <div className="flex justify-between"><span className="text-slate-400">Referência</span><span className="font-mono text-cyan-300">{order.reference}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Valor</span><span className="font-mono">{order.amountMT.toFixed(2)} MT</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Recebe</span><span className="font-mono text-emerald-300">+{order.amountBC.toLocaleString('pt-PT')} BC</span></div>
              </div>

              {order.method === 'paypal' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    Vai ser redirecionado para o PayPal para concluir o pagamento. Assim que o PayPal confirmar, os
                    Blue Coins entram na sua carteira e receberá o e-mail de confirmação.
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
                  <button
                    onClick={() => copy(order.reference, 'ref')}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                  >
                    {copied === 'ref' ? '✓ Referência copiada' : 'Copiar referência'}
                  </button>
                </div>
              )}

              {order.method === 'bank' && order.bank && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    {order.instructions || 'Indique a referência na descrição da transferência.'}
                  </p>
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1.5">
                    <div className="flex justify-between"><span className="text-slate-400">Banco</span><span>{order.bank.banco}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Titular</span><span>{order.bank.titular}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">IBAN</span><span className="font-mono">{order.bank.iban}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">SWIFT</span><span className="font-mono">{order.bank.swift}</span></div>
                  </div>
                  <button
                    onClick={() => copy(order.bank!.iban, 'iban')}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                  >
                    {copied === 'iban' ? '✓ IBAN copiado' : 'Copiar IBAN'}
                  </button>
                </div>
              )}

              {order.method === 'blueworld' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    Abra o Blue World Pay no telemóvel, escolha a sua carteira e confirme com a referência abaixo.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'mpesa', label: '📱 M-Pesa', hint: '84 / 85 xxx xxxx' },
                      { id: 'emola', label: '🏦 e-Mola', hint: '86 / 87 xxx xxxx' },
                    ].map((w) => (
                      <div key={w.id} className="p-3 rounded-xl border border-slate-700 bg-slate-950/50">
                        <div className="font-bold text-xs text-slate-100">{w.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{w.hint}</div>
                      </div>
                    ))}
                  </div>
                  {order.payUrl && (
                    <a
                      href={order.payUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm text-center transition"
                    >
                      📱 Abrir Blue World Pay
                    </a>
                  )}
                  <button
                    onClick={() => copy(order.reference, 'ref')}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
                  >
                    {copied === 'ref' ? '✓ Referência copiada' : 'Copiar referência'}
                  </button>
                </div>
              )}

              <div className="mt-4 p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200">
                ⏳ Aguardando confirmação. Esta janela verifica o estado automaticamente a cada 4 segundos.
              </div>
              <button onClick={onClose} className="mt-3 w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition">
                Fechar (a confirmação continua em segundo plano)
              </button>
            </div>
          ) : (
            /* ---------- FORMULÁRIO ---------- */
            <div className="space-y-4">
              {/* Valor */}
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
                    <button
                      key={v}
                      onClick={() => setAmount(String(v))}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 transition"
                    >
                      {v} MT
                    </button>
                  ))}
                </div>
              </div>

              {/* Resumo */}
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%)</span><span className="text-amber-300">− {fee.toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebes</span><span className="text-cyan-300 font-mono text-base">{bc.toLocaleString('pt-PT')} BC</span></div>
              </div>

              {/* E-mail (carteira) */}
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-bold">✉️ E-mail para receber a carteira</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="o-seu-email@exemplo.com"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  É para este endereço que enviamos a confirmação da carteira Blue Coin.
                </p>
              </div>

              {/* Método */}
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
                <p className="text-[10px] text-slate-500 mt-2">
                  {METHODS.find((m) => m.id === method)?.hint}
                </p>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <button
                onClick={submit}
                disabled={!valid || loading}
                className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black text-sm transition active:scale-[0.98] shadow-lg shadow-cyan-600/20"
              >
                {loading ? '⏳ A processar...' : `💰 Depositar ${amt > 0 ? amt.toFixed(2) : '0'} MT`}
              </button>

              <p className="text-[10px] text-slate-600 text-center leading-relaxed">
                ⚠️ Valores fictícios em ambiente do jogo. Em produção, o PayPal valida a transação e o
                webhook credita a carteira automaticamente.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
