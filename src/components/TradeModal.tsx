import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  X,
  Truck,
  Ship,
  TrendingUp,
  ArrowRight,
  Plus,
  Trash2,
  DollarSign,
  Package,
} from 'lucide-react';

export const TradeModal: React.FC = () => {
  const {
    cities,
    tradeGoods,
    tradeRoutes,
    createTradeRoute,
    removeTradeRoute,
    player,
    setActiveModal,
  } = useGame();

  const [fromCity, setFromCity] = useState<string>('blue-industrial');
  const [toCity, setToCity] = useState<string>('blue-city');
  const [selectedGoodId, setSelectedGoodId] = useState<string>(tradeGoods[0]?.id || '');
  const [volume, setVolume] = useState<number>(25);
  const [transportType, setTransportType] = useState<'caminhao' | 'navio' | 'trem_maglev'>('caminhao');

  const selectedGood = tradeGoods.find((g) => g.id === selectedGoodId) || tradeGoods[0];
  const unitProfit = selectedGood ? selectedGood.baseSellPrice - selectedGood.baseBuyPrice : 20;
  const estimatedProfitPerCycle = Math.round(volume * unitProfit * 0.85);

  const handleCreate = () => {
    if (fromCity === toCity) return;
    createTradeRoute(fromCity, toCity, selectedGoodId, volume, transportType);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-emerald-500/30 w-full max-w-4xl max-h-[90vh] rounded-3xl flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-100">
                Logística & Comércio Intermunicipal
              </h3>
              <p className="text-xs text-slate-400">
                Conecte fábricas, praias e centros financeiros através de rotas de carga lucrativas.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Active Routes List */}
          <div>
            <h4 className="font-bold text-sm text-slate-200 mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Rotas Comerciais Ativas da sua Frota
            </h4>

            {tradeRoutes.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-500">
                Nenhuma rota ativa no momento. Crie um novo frete intermunicipal abaixo.
              </div>
            ) : (
              <div className="space-y-2.5">
                {tradeRoutes.map((route) => {
                  const from = cities.find((c) => c.id === route.fromCityId);
                  const to = cities.find((c) => c.id === route.toCityId);
                  const good = tradeGoods.find((g) => g.id === route.goodId);

                  return (
                    <div
                      key={route.id}
                      className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-2xl">{good?.icon || '📦'}</div>
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                            <span>{from?.name}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{to?.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Mercadoria: <strong className="text-slate-300">{good?.name}</strong> •{' '}
                            {route.volumePerCycle} {good?.unit}/ciclo
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono">
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase">Lucro Estimado</div>
                          <div className="text-emerald-400 font-bold">
                            +{route.profitPerCycle.toLocaleString()} BC/ciclo
                          </div>
                        </div>

                        <button
                          onClick={() => removeTradeRoute(route.id)}
                          className="p-2 rounded-xl text-rose-400 hover:bg-rose-950/40 transition"
                          title="Cancelar Rota"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* New Route Creation Panel */}
          <div className="bg-slate-950/70 p-5 rounded-2xl border border-slate-800 space-y-4">
            <h4 className="font-bold text-sm text-slate-200 flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              Contratar Nova Rota Intermunicipal
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Cidade de Origem (Produtora)</label>
                <select
                  value={fromCity}
                  onChange={(e) => setFromCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Cidade de Destino (Consumidora)</label>
                <select
                  value={toCity}
                  onChange={(e) => setToCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Mercadoria / Carga</label>
                <select
                  value={selectedGoodId}
                  onChange={(e) => setSelectedGoodId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  {tradeGoods.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.icon} {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Transport Options & Volume */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Volume de Carga por Ciclo:</span>
                  <span className="font-mono font-bold text-cyan-400">{volume} unidades</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  step="5"
                  value={volume}
                  onChange={(e) => setVolume(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Meio de Transporte</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'caminhao', label: 'Caminhão', icon: '🚚' },
                    { id: 'navio', label: 'Navio', icon: '🚢' },
                    { id: 'trem_maglev', label: 'Trem Maglev', icon: '🚄' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTransportType(t.id as any)}
                      className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 transition ${
                        transportType === t.id
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{t.icon}</span>
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Route Summary & Commit */}
            <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono">
                <span className="text-slate-400">Lucro Líquido Previsto: </span>
                <strong className="text-emerald-400">+{estimatedProfitPerCycle.toLocaleString()} BC</strong>
                <span className="text-slate-500"> / ciclo</span>
              </div>

              <button
                onClick={handleCreate}
                disabled={player.blueCoins < 18000 || fromCity === toCity}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg transition disabled:opacity-50"
              >
                Inaugurar Rota (Custo de Ativação: 18.000 BC)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
