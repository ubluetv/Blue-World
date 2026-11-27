import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { X, ArrowDownUp, DollarSign, Coins, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { DepositModal } from './DepositModal';

export const ExchangeModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { player, depositMT, withdrawMT, exchangeRate, marketExchangeRate, exchangeTransactions } = useGame();
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmount] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [rateTrend, setRateTrend] = useState<'up' | 'down' | 'stable'>('stable');

  const fee = 0.05;
  const num = parseFloat(amount) || 0;

  // Use market rate for display, base rate for calculations
  const effectiveRate = marketExchangeRate;

  useEffect(() => {
    setRateTrend(Math.random() > 0.5 ? 'up' : Math.random() > 0.3 ? 'down' : 'stable');
  }, [marketExchangeRate]);

  const handleDeposit = () => {
    if (num < 20) return;
    setShowPayment(true);
  };

  const handlePaymentSuccess = () => {
    depositMT(num);
    setAmount('');
    setShowPayment(false);
  };

  // O DepositModal credita os BC internamente quando o servidor confirma.
  void handlePaymentSuccess;

  const handleWithdraw = () => {
    const bcAmount = num; // user enters BC amount
    if (withdrawMT(bcAmount)) {
      setAmount('');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="max-w-md w-full mx-4 bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-emerald-300">💱 Câmbio Blue Coin</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
        </div>

        <div className="mb-4 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Taxa de Mercado:</span>
            <div className="flex items-center gap-1">
              <span className="text-cyan-300 font-mono">{effectiveRate.toFixed(2)} BC/MT</span>
              {rateTrend === 'up' && <TrendingUp className="w-3 h-3 text-emerald-400" />}
              {rateTrend === 'down' && <TrendingDown className="w-3 h-3 text-red-400" />}
              {rateTrend === 'stable' && <Minus className="w-3 h-3 text-slate-500" />}
            </div>
          </div>
          <div className="flex justify-between"><span className="text-slate-400">Taxa de câmbio:</span><span className="text-amber-300 font-mono">5%</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Saldo MT:</span><span className="text-emerald-300 font-mono">{player.realBalanceMT.toFixed(2)} MT</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Saldo BC:</span><span className="text-cyan-300 font-mono">{player.blueCoins.toLocaleString()} BC</span></div>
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
            {mode === 'deposit' ? 'Valor em Meticais (MT) — mín. 20' : 'Valor em Blue Coins (BC) — mín. ' + (20 * effectiveRate)}
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={mode === 'deposit' ? '20' : String(20 * effectiveRate)}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {num > 0 && (
          <div className="mb-4 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs">
            {mode === 'deposit' ? (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Depósito:</span><span className="text-emerald-300">{num} MT</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%):</span><span className="text-amber-300">{(num * fee).toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebe:</span><span className="text-cyan-300">{(num * (1 - fee) * effectiveRate).toFixed(0)} BC</span></div>
              </>
            ) : (
              <>
                <div className="flex justify-between"><span className="text-slate-400">Saque:</span><span className="text-cyan-300">{num} BC</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Taxa (5%):</span><span className="text-amber-300">{(num / effectiveRate * fee).toFixed(2)} MT</span></div>
                <div className="flex justify-between font-bold"><span className="text-slate-200">Recebe:</span><span className="text-emerald-300">{(num / effectiveRate * (1 - fee)).toFixed(2)} MT</span></div>
              </>
            )}
          </div>
        )}

        <button
          onClick={mode === 'deposit' ? handleDeposit : handleWithdraw}
          disabled={num <= 0}
          className={`w-full py-2.5 rounded-xl font-bold text-sm transition ${
            mode === 'deposit'
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-800 disabled:text-slate-500'
              : 'bg-amber-600 hover:bg-amber-500 text-white disabled:bg-slate-800 disabled:text-slate-500'
          }`}
        >
          {mode === 'deposit' ? 'Depositar' : 'Sacar'}
        </button>

        {exchangeTransactions.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-bold text-slate-300 mb-2">Histórico recente</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {exchangeTransactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-[10px] flex justify-between">
                  <span className={tx.type === 'deposit' ? 'text-emerald-300' : 'text-amber-300'}>
                    {tx.type === 'deposit' ? 'Depósito' : 'Saque'}
                  </span>
                  <span className="text-slate-400">{tx.amountBC.toLocaleString()} BC</span>
                  <span className="text-slate-500">{new Date(tx.createdAt).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3 text-[10px] text-slate-500 text-center">
          Terrenos a partir de 100 MT • Trocas a partir de 20 MT • Blue Coin tem valor real
        </div>
      </div>

      {showPayment && (
        <DepositModal onClose={() => setShowPayment(false)} />
      )}
    </div>
  );
};