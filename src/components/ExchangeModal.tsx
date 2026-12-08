import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { CreditCard, Landmark, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { DepositModal } from './DepositModal';
import { paymentsApi, type PayoutRequest } from '../utils/paymentsApi';
import { BASE_EXCHANGE_RATE, EXCHANGE_FEE, MIN_WITHDRAW_BC } from '../config/economy';

export const ExchangeModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { player, refreshWallet, authToken, marketExchangeRate, exchangeTransactions } = useGame();
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [rateTrend, setRateTrend] = useState<'up' | 'down' | 'stable'>('stable');

  const [payoutMethod, setPayoutMethod] = useState<'paypal' | 'bank'>('paypal');
  const [destination, setDestination] = useState('');
  const [holder, setHolder] = useState(player?.name || '');
  const [bankName, setBankName] = useState('');
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutError, setPayoutError] = useState('');
  const [payoutMessage, setPayoutMessage] = useState('');

  const fee = EXCHANGE_FEE;
  const num = parseFloat(amount) || 0;
  const effectiveRate = marketExchangeRate;

  useEffect(() => {
    setRateTrend(Math.random() > 0.5 ? 'up' : Math.random() > 0.3 ? 'down' : 'stable');
  }, [marketExchangeRate]);

  const loadPayouts = async () => {
    if (!authToken) return;
    try {
      const res = await paymentsApi.myPayouts(authToken);
      setPayouts(res.payouts || []);
    } catch {}
  };

  useEffect(() => {
    if (mode === 'withdraw') void loadPayouts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, authToken]);

  const handleDeposit = () => {
    if (num < 20) return;
    setShowPayment(true);
  };

  const handleWithdraw = async () => {
    setPayoutError('');
    setPayoutMessage('');
    if (!authToken) {
      setPayoutError('Entra na tua conta Blue World para pedir um saque.');
      return;
    }
    const amountBC = Math.round(num);
    if (amountBC < MIN_WITHDRAW_BC) {
      setPayoutError(`Saque mínimo: ${MIN_WITHDRAW_BC} BC (${MIN_WITHDRAW_BC / BASE_EXCHANGE_RATE} MT).`);
      return;
    }
    if (payoutMethod === 'paypal' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination.trim())) {
      setPayoutError('Indica o email da tua conta PayPal.');
      return;
    }
    if (payoutMethod === 'bank' && (destination.trim().length < 8 || holder.trim().length < 2)) {
      setPayoutError('Indica o IBAN e o titular da conta bancária.');
      return;
    }

    setPayoutLoading(true);
    try {
      const res = await paymentsApi.requestPayout(authToken, {
        method: payoutMethod,
        amountBC,
        destination: destination.trim(),
        holder: holder.trim(),
        bankName: bankName.trim(),
      });
      setPayoutMessage(res.message || 'Pedido de saque registado.');
      setPayouts((prev) => [res.payout, ...prev]);
      setAmount('');
      await refreshWallet?.();
    } catch (err: any) {
      setPayoutError(err?.message || 'Não foi possível pedir o saque.');
    }
    setPayoutLoading(false);
  };

  const mtGross = num / BASE_EXCHANGE_RATE;
  const mtFee = mtGross * fee;
  const mtNet = mtGross - mtFee;
  const canWithdraw = num >= MIN_WITHDRAW_BC && !!authToken;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 sm:p-4">
      <div className="max-w-md w-full max-h-[94vh] overflow-y-auto bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-emerald-300">💱 Câmbio Blue Coin</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
        </div>

        <div className="mb-4 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Taxa de mercado:</span>
            <div className="flex items-center gap-1">
              <span className="text-cyan-300 font-mono">{effectiveRate.toFixed(2)} BC/MT</span>
              {rateTrend === 'up' && <TrendingUp className="w-3 h-3 text-emerald-400" />}
              {rateTrend === 'down' && <TrendingDown className="w-3 h-3 text-red-400" />}
              {rateTrend === 'stable' && <Minus className="w-3 h-3 text-slate-500" />}
            </div>
          </div>
          <div className="flex justify-between"><span className="text-slate-400">Taxa oficial:</span><span className="text-slate-300 font-mono">{BASE_EXCHANGE_RATE} BC/MT</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Taxa de câmbio:</span><span className="text-amber-300 font-mono">5%</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Saldo BC:</span><span className="text-cyan-300 font-mono">{player.blueCoins.toLocaleString('pt-PT')} BC</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Saldo MT:</span><span className="text-emerald-300 font-mono">{player.realBalanceMT.toFixed(2)} MT</span></div>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode('deposit')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${mode === 'deposit' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            Depositar MT → BC
          </button>
          <button
            onClick={() => setMode('withdraw')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${mode === 'withdraw' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            Sacar BC → MT
          </button>
        </div>

        <div className="mb-4">
          <label className="text-xs text-slate-400 mb-1 block">
            {mode === 'deposit' ? 'Valor em Meticais (MT) — mín. 20' : `Valor em Blue Coins (BC) — mín. ${MIN_WITHDRAW_BC}`}
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={mode === 'deposit' ? '20' : String(MIN_WITHDRAW_BC)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {num > 0 && (
          <div className="mb-4 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
            {mode === 'deposit' ? (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Depósito:</span><span className="text-emerald-300">{num} MT</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%):</span><span className="text-amber-300">{(num * fee).toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebe:</span><span className="text-cyan-300">{(num * (1 - fee) * effectiveRate).toFixed(0)} BC</span></div>
              </>
            ) : (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Saque:</span><span className="text-cyan-300">{num.toLocaleString('pt-PT')} BC</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%):</span><span className="text-amber-300">{mtFee.toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebe:</span><span className="text-emerald-300">{mtNet.toFixed(2)} MT</span></div>
              </>
            )}
          </div>
        )}

        {mode === 'withdraw' && (
          <div className="mb-4 space-y-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block font-bold">Receber em</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setPayoutMethod('paypal')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition ${
                    payoutMethod === 'paypal' ? 'border-cyan-500/60 bg-cyan-950/60 text-cyan-300' : 'border-slate-800 bg-slate-950/50 text-slate-400'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" /> PayPal
                </button>
                <button
                  onClick={() => setPayoutMethod('bank')}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold transition ${
                    payoutMethod === 'bank' ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300' : 'border-slate-800 bg-slate-950/50 text-slate-400'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" /> Banco
                </button>
              </div>
            </div>

            {payoutMethod === 'paypal' ? (
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Email PayPal</label>
                <input
                  type="email"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="a-tua-conta@paypal.com"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">IBAN</label>
                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="MZ00 0000 0000 0000 0000 0"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Titular</label>
                    <input
                      value={holder}
                      onChange={(e) => setHolder(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Banco</label>
                    <input
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Banco"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {payoutError && <div className="mb-3 p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">{payoutError}</div>}
        {payoutMessage && <div className="mb-3 p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-300">{payoutMessage}</div>}

        <button
          onClick={mode === 'deposit' ? handleDeposit : handleWithdraw}
          disabled={mode === 'deposit' ? num <= 0 : !canWithdraw || payoutLoading}
          className={`w-full py-2.5 rounded-xl font-bold text-sm transition ${
            mode === 'deposit'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-800 disabled:text-slate-500'
              : 'bg-amber-600 hover:bg-amber-500 text-white disabled:bg-slate-800 disabled:text-slate-500'
          }`}
        >
          {mode === 'deposit' ? 'Depositar' : payoutLoading ? '⏳ A registar…' : 'Sacar'}
        </button>

        {mode === 'withdraw' && payouts.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-bold text-slate-300 mb-2 flex items-center justify-between">
              <span>Pedidos de saque</span>
              <button onClick={() => void loadPayouts()} className="text-[10px] text-cyan-400 hover:text-cyan-300">Atualizar</button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {payouts.slice(0, 10).map((p) => (
                <div key={p.id} className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-[10px] flex items-center justify-between gap-2">
                  <span className="font-mono text-slate-500 truncate">{p.reference}</span>
                  <span className="text-cyan-300 font-mono shrink-0">{p.amountBC.toLocaleString('pt-PT')} BC</span>
                  <span className="text-emerald-300 font-mono shrink-0">{p.netMT.toFixed(2)} MT</span>
                  <span
                    className={`font-bold shrink-0 ${
                      p.status === 'paid' ? 'text-emerald-400' : p.status === 'rejected' ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {p.status === 'paid' ? 'pago' : p.status === 'rejected' ? 'rejeitado' : p.status === 'processing' ? 'a processar' : 'pendente'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'deposit' && exchangeTransactions.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-bold text-slate-300 mb-2">Histórico recente</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {exchangeTransactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-[10px] flex justify-between">
                  <span className={tx.type === 'deposit' ? 'text-emerald-300' : 'text-amber-300'}>
                    {tx.type === 'deposit' ? 'Depósito' : 'Saque'}
                  </span>
                  <span className="text-slate-400">{tx.amountBC.toLocaleString('pt-PT')} BC</span>
                  <span className="text-slate-500">{new Date(tx.createdAt).toLocaleTimeString('pt-PT')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 text-[10px] text-slate-500 text-center leading-relaxed">
          Terrenos a partir de 100 MT · Saques a partir de {MIN_WITHDRAW_BC} BC · Blue Coin tem valor real.
          {mode === 'withdraw' && ' O saldo é debitado no pedido e devolvido se for rejeitado.'}
        </div>
      </div>

      {showPayment && <DepositModal onClose={() => setShowPayment(false)} />}
    </div>
  );
};
