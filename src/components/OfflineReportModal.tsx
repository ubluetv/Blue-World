import React from 'react';
import { useGame } from '../context/GameContext';
import { Moon, CheckCircle2, TrendingUp, Users, DollarSign, ArrowRight, ShieldCheck, X } from 'lucide-react';

export const OfflineReportModal: React.FC = () => {
  const { offlineSummary, clearOfflineSummary, setActiveModal } = useGame();

  if (!offlineSummary) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-indigo-500/40 w-full max-w-xl rounded-3xl p-6 shadow-2xl flex flex-col space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-950 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Moon className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-mono text-indigo-400 uppercase font-bold">
                O MUNDO NÃO PARA — PERSISTÊNCIA 24/7
              </span>
              <h3 className="text-lg font-black text-slate-100">
                Relatório de Ausência ({offlineSummary.simulatedHours}h fora do jogo)
              </h3>
            </div>
          </div>
          <button
            onClick={() => {
              clearOfflineSummary();
              setActiveModal('none');
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Financial Recap Grid */}
        <div className="grid grid-cols-2 gap-3 font-mono">
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Lucro Líquido Gerado</div>
            <div className="text-xl font-black text-emerald-400 mt-1">
              +{offlineSummary.netProfit.toLocaleString()} <span className="text-xs text-slate-400">BC</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Clientes Atendidos</div>
            <div className="text-xl font-black text-cyan-300 mt-1">
              {offlineSummary.customersServed.toLocaleString()}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Despesas & Salários</div>
            <div className="text-sm font-bold text-rose-400 mt-1">
              -{offlineSummary.expensesPaid.toLocaleString()} BC
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="text-[10px] text-slate-500 uppercase">Impostos Municipais Pagos</div>
            <div className="text-sm font-bold text-purple-400 mt-1">
              {offlineSummary.taxesPaid.toLocaleString()} BC
            </div>
          </div>
        </div>

        {/* Narrative Events Bullet Points */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-300 uppercase font-mono">
            Acontecimentos enquanto você estava offline:
          </h4>
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-2 text-xs text-slate-300">
            {offlineSummary.keyEvents.map((evt, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{evt}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Dismiss Button */}
        <button
          onClick={() => {
            clearOfflineSummary();
            setActiveModal('none');
          }}
          className="w-full py-3 rounded-2xl font-bold text-xs bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-xl shadow-cyan-500/20 transition flex items-center justify-center gap-2"
        >
          <span>Receber Lucros e Entrar no Mundo</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
