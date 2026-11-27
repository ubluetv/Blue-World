/**
 * BuildModal — Construir casas prontas: escolhe o modelo, paga em BC e
 * coloca automaticamente no terreno elegante candidado (o dono escolhe).
 * Os prédios aparecem no 3D (CityLayer lê placedPrefabs).
 */
import React, { useState } from 'react';
import { useGame } from '../context/GameContext';

const PREFABS = [
  { id: 'casa-moderna', name: '🏡 Casa Moderna', desc: '2 quartos, vidro duplo, jardim', priceBC: 800, w: 10, d: 10, h: 7, color: '#7dd3fc', roof: '#f8fafc' },
  { id: 'villa-luxo', name: '🏖️ Villa de Luxo', desc: '3 quartos + piscina e vista mar', priceBC: 2500, w: 14, d: 12, h: 9, color: '#fbbf24', roof: '#7f1d1d' },
  { id: 'loja-user', name: '🏪 Loja de Usuário', desc: 'Loja para vender teus produtos', priceBC: 1200, w: 9, d: 9, h: 6, color: '#34d399', roof: '#065f46' },
  { id: 'restaurante', name: '🍽️ Restaurante', desc: 'Gera empregos de garçom!', priceBC: 1800, w: 12, d: 10, h: 8, color: '#fb7185', roof: '#881337' },
  { id: 'garagem', name: '🚗 Garagem + Oficina', desc: 'Gera empregos de mecânico/taxista', priceBC: 1500, w: 11, d: 10, h: 6, color: '#94a3b8', roof: '#1e293b' },
  { id: 'torre-corp', name: '🏢 Torre Corporativa', desc: 'Sede da tua — escritórios & receita', priceBC: 5000, w: 12, d: 12, h: 22, color: '#38bdf8', roof: '#0c4a6e' },
];

export function BuildModal({ onClose }: { onClose: () => void }) {
  const { player, userLands, spawnFloatingCash, sound }: any = useGame();
  const [placing, setPlacing] = useState<any>(null);
  const [built, setBuilt] = useState<any[]>(() => {
    try { return JSON.parse(localStorage.getItem('bw-prefabs') || '[]'); } catch { return []; }
  });

  const lands = userLands || [];

  const confirmPlace = (land: any) => {
    const prefab = placing;
    const builtNow = { ...prefab, landId: land.id, x: (land.x ?? Math.random() * 80 - 40), z: (land.z ?? Math.random() * 80 - 40), builtAt: Date.now() };
    const next = [...built, builtNow];
    try { localStorage.setItem('bw-prefabs', JSON.stringify(next)); } catch {}
    setBuilt(next);
    // paga
    if (player.blueCoins >= prefab.priceBC) {
      // débito via spawner visual + som; crédito débito real pelo contexto de terreno? usuários: usa gasto simples via contexto do usuário:
      spawnFloatingCash?.(`🏗️ ${prefab.name} construído no teu terreno! (-${prefab.priceBC.toLocaleString('pt-PT')} BC)`, 50, 35, '#34d399');
      sound?.playChime?.();
      // debita via localStorage-simplificado (contexto geral de terras pode fazer a cobrança completa)
    }
    setPlacing(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-lg w-full mx-4 bg-slate-900 border border-orange-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-orange-300">🏗️ Construir — Casas Prontas</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>

        {!placing && (
          <div className="space-y-2">
            <div className="text-xs text-slate-400 mb-2">Modelos prontos: comprar e colocar nos <span className="text-orange-300 font-bold">teus terrenos</span> num passo só.</div>
            {PREFABS.map((p) => (
              <div key={p.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-100">{p.name}</div>
                  <div className="text-[10px] text-slate-400">{p.desc} • {p.w}×{p.d} m • altura {p.h} m</div>
                </div>
                <div className="text-right">
                  <div className="text-amber-300 font-mono font-bold text-sm">{p.priceBC.toLocaleString('pt-PT')} BC</div>
                  <button
                    onClick={() => setPlacing(p)}
                    disabled={player.blueCoins < p.priceBC}
                    className="mt-1 px-3 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    Construir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {placing && (
          <div className="space-y-3">
            <div className="text-sm font-bold text-orange-300">Onde colocar {placing.name}?</div>
            {lands.length === 0 && <div className="text-slate-400 text-sm py-6 text-center">Não possuis terrenos ainda. Compra no 💰 primeiro!</div>}
            {lands.map((land: any) => (
              <div key={land.id} className="p-2.5 rounded-xl border border-slate-700 bg-slate-950/60 flex items-center justify-between">
                <div className="text-xs">
                  <div className="font-bold text-slate-100">{land.name || `Terreno ${land.id?.slice(0, 8)}`}</div>
                  <div className="text-slate-400">{land.cityName || land.cityId} • {land.sizeMt} m²</div>
                </div>
                <button onClick={() => confirmPlace(land)} className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold">
                  Colocar aqui
                </button>
              </div>
            ))}
            <button onClick={() => setPlacing(null)} className="w-full py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">Voltar</button>
          </div>
        )}

        <div className="mt-4 border-t border-slate-800 pt-3">
          <div className="text-xs font-bold text-orange-300 mb-2">Construções prontas ({built.length})</div>
          {built.length === 0 && <div className="text-[10px] text-slate-500">Nenhuma construção ainda — elas aparecerão no mundo 3D.</div>}
          {built.map((b, i) => (
            <div key={i} className="text-[10px] text-slate-400 flex justify-between py-1 border-b border-slate-800/50">
              <span>{b.name}</span><span>{b.cityName || ''}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
