/**
 * ProfessionPanel — Painel da profissão ativa.
 * Mostra o estado do trabalho (passageiro, encomenda, barraca) e as ações.
 */
import React, { useState, useEffect } from 'react';
import { worldBus } from '../game3d/worldBus';
import { professionActions } from '../game3d/ProfessionController';
import { formatDistance } from '../game3d/worldMap';
import { PROFESSIONS } from '../game3d/professions';

export function ProfessionPanel() {
  const [state, setState] = useState(worldBus.profession);
  const [flash, setFlash] = useState('');

  useEffect(() => {
    const t = setInterval(() => setState({ ...worldBus.profession }), 250);
    return () => clearInterval(t);
  }, []);

  if (!state.id) return null;
  const prof = PROFESSIONS.find((p) => p.id === state.id);
  if (!prof) return null;

  const act = (fn: () => void, msg: string) => {
    fn();
    setFlash(msg);
    setTimeout(() => setFlash(''), 1800);
  };

  return (
    <div className="pointer-events-auto w-[min(300px,calc(100vw-1.5rem))] bg-slate-950/90 backdrop-blur-md border rounded-2xl shadow-2xl overflow-hidden" style={{ borderColor: `${prof.color}66` }}>
      <div className="px-3 py-2 flex items-center gap-2 border-b border-slate-800" style={{ background: `${prof.color}18` }}>
        <span className="text-lg">{prof.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[9px] font-black uppercase tracking-widest" style={{ color: prof.color }}>
            Profissão ativa
          </div>
          <div className="text-xs font-bold text-slate-100 truncate">{prof.title}</div>
        </div>
      </div>

      <div className="p-3 space-y-2">
        {/* TAXISTA */}
        {state.id === 'taxista' && state.passenger && (
          <>
            <div className="text-[11px] text-slate-200">
              {state.passenger.state === 'a bordo' ? (
                <>
                  <span className="text-emerald-300 font-bold">{state.passenger.name}</span> a bordo →
                  <span className="text-cyan-300 font-bold"> {state.passenger.destination}</span>
                </>
              ) : (
                <>
                  ✋ <span className="text-amber-300 font-bold">{state.passenger.name}</span> está a fazer sinal
                </>
              )}
            </div>
            {state.passenger.state === 'a bordo' && (
              <>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all" style={{ width: `${state.passenger.progress * 100}%` }} />
                </div>
                <div className="flex justify-between text-[9px] text-slate-400">
                  <span>Tarifa: <span className="font-mono text-amber-300">{state.passenger.fare} BC</span></span>
                  <span>{Math.round(state.passenger.progress * 100)}%</span>
                </div>
              </>
            )}
            {state.passenger.state === 'esperando' && (
              <button
                onClick={() => act(professionActions.pickup, '🚕 Passageiro a bordo!')}
                className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-[11px] transition"
              >
                🚕 Apanhar passageiro
              </button>
            )}
          </>
        )}

        {/* ESTAFETA */}
        {state.id === 'estafeta' && state.delivery && (
          <>
            <div className="text-[11px] text-slate-200">
              📦 <span className="font-bold">{state.delivery.item}</span>
              <br />
              <span className="text-cyan-300">→ {state.delivery.destination}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all" style={{ width: `${state.delivery.progress * 100}%` }} />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400">
              <span>Recompensa: <span className="font-mono text-emerald-300">{state.delivery.reward} BC</span></span>
              <span>{Math.round(state.delivery.progress * 100)}%</span>
            </div>
            <button
              onClick={() => act(professionActions.deliver, '📦 Encomenda entregue!')}
              className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-[11px] transition"
            >
              📦 Entregar encomenda
            </button>
          </>
        )}
        {state.id === 'estafeta' && !state.delivery && (
          <div className="text-[11px] text-slate-400 text-center py-2">A aguardar nova encomenda…</div>
        )}

        {/* COMERCIANTE */}
        {state.id === 'comerciante' && (
          <>
            {state.stall ? (
              <>
                <div className="text-[11px] text-slate-200">
                  🛒 Barraca montada • <span className="font-mono text-cyan-300">{state.stall.product}</span>
                  <br />
                  Preço: <span className="font-mono text-amber-300">{state.stall.price} BC</span> • Stock: <span className="font-mono">{state.stall.stock}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-fuchsia-500 to-pink-400 transition-all" style={{ width: `${(state.stall.sold / 20) * 100}%` }} />
                </div>
                <div className="flex justify-between text-[9px] text-slate-400">
                  <span>Vendas: <span className="font-mono text-emerald-300">{state.stall.sold}</span></span>
                  <span>Arrecadado: <span className="font-mono text-emerald-300">{state.stall.earnings} BC</span></span>
                </div>
                <button
                  onClick={() => act(professionActions.stall, '🛒 Barraca recolhida')}
                  className="w-full py-2 rounded-xl bg-fuchsia-700 hover:bg-fuchsia-600 text-white font-black text-[11px] transition"
                >
                  🛒 Recolher barraca
                </button>
              </>
            ) : (
              <>
                <div className="text-[11px] text-slate-300 leading-relaxed">{prof.howTo}</div>
                <button
                  onClick={() => act(professionActions.stall, '🛒 Barraca montada!')}
                  className="w-full py-2 rounded-xl bg-fuchsia-700 hover:bg-fuchsia-600 text-white font-black text-[11px] transition"
                >
                  🛒 Montar barraca (150 BC)
                </button>
              </>
            )}
          </>
        )}

        {flash && (
          <div className="text-[10px] text-emerald-300 text-center animate-pulse">{flash}</div>
        )}
      </div>
    </div>
  );
}
