import React from 'react';
import { useGame } from '../context/GameContext';
import { X, User, CreditCard, History, ArrowLeft, DollarSign, Coins, Building2, TrendingUp, TrendingDown, Minus, Wallet } from 'lucide-react';

export const UserProfileModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    userAccount,
    userLands,
    userTransactions,
    player,
    isUserRegistered,
    marketExchangeRate,
    sellLandWithMT,
  } = useGame();

  if (!isUserRegistered || !userAccount) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
        <div className="max-w-md w-full mx-4 bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl text-center">
          <User className="w-12 h-12 text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-black text-amber-300 mb-1">Perfil do Usuário</h2>
          <p className="text-sm text-slate-300 mb-4">Você precisa se cadastrar para acessar seu perfil.</p>
          <button onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm transition">
            Fechar
          </button>
        </div>
      </div>
    );
  }

  const totalLandsValue = userLands.reduce((sum, l) => sum + l.priceMT, 0);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="max-w-2xl w-full mx-4 bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
              {userAccount.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-100">{userAccount.name}</h2>
              <p className="text-xs text-cyan-400 font-mono">CID: {userAccount.citizenId}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
        </div>

        {/* Saldos */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="text-xs text-slate-400 uppercase font-bold">Saldo MT</div>
            <div className="text-2xl font-black text-emerald-300 font-mono">{userAccount.realBalanceMT.toFixed(2)} MT</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="text-xs text-slate-400 uppercase font-bold">Blue Coins</div>
            <div className="text-2xl font-black text-cyan-300 font-mono">{player.blueCoins.toLocaleString()} BC</div>
          </div>
        </div>

        {/* Mercado */}
        <div className="mb-6 p-4 rounded-2xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">Mercado Blue Coin</h3>
          </div>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-1">
              <span className="text-cyan-300 font-mono font-bold">{marketExchangeRate.toFixed(2)}</span>
              <span className="text-xs text-slate-500">BC/MT</span>
            </div>
            <Wallet className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="text-xs text-slate-500 mt-1">Taxa flutua a cada 30s • Blue Coin como criptomoeda</div>
        </div>

        <div className="space-y-6">
          {/* Terrenos */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">Meus Terrenos ({userLands.length})</h3>
            </div>
            <div className="space-y-2">
              {userLands.length === 0 ? (
                <div className="text-slate-500 text-sm text-center py-4">Nenhum terreno comprado ainda.</div>
              ) : (
                userLands.map((land) => (
                  <div key={land.id} className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-950/10">
                    <div className="flex justify-between mb-1">
                      <div className="font-bold text-sm text-slate-100">{land.name}</div>
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded">{land.sizeMt}mt</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {land.priceMT} MT ≈ {land.priceBC.toLocaleString()} BC
                    </div>
                    <button
                      onClick={() => sellLandWithMT(land.id)}
                      className="mt-2 w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold transition"
                    >
                      Revender Terreno
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="mt-2 text-[10px] text-slate-500">
              Valor total dos terrenos: {totalLandsValue.toFixed(2)} MT
            </div>
          </div>

          {/* Histórico de transações */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <History className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-slate-100">Histórico de Transações</h3>
            </div>
            <div className="space-y-2">
              {userTransactions.length === 0 ? (
                <div className="text-slate-500 text-sm text-center py-4">Nenhuma transação ainda.</div>
              ) : (
                userTransactions.map((tx) => (
                  <div key={tx.id} className="p-3 rounded-xl border border-slate-700 bg-slate-950/60 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm text-slate-100">{tx.description}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{new Date(tx.createdAt).toLocaleDateString('pt-BR')} {new Date(tx.createdAt).toLocaleTimeString('pt-BR')}</div>
                    </div>
                    <div className="text-right">
                      <div className={`text-sm font-mono font-bold ${tx.type === 'deposit' ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {tx.type === 'deposit' ? '+' : '-'}{tx.amountBC.toLocaleString()} BC
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        {tx.status === 'completed' ? 'Concluído' : 'Pendente'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slate-800 text-[10px] text-slate-500 text-center">
          Blue World — Sua economia virtual com valor real
        </div>
      </div>
    </div>
  );
};