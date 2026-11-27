import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { Plot } from '../types/game';
import {
  Building2,
  Store,
  DollarSign,
  Users,
  Percent,
  PlusCircle,
  Eye,
  SlidersHorizontal,
  Flame,
  TrendingUp,
  MapPin,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

export const CityIsometricView: React.FC = () => {
  const {
    cities,
    selectedCityId,
    selectedPlotId,
    selectPlot,
    setCameraLevel,
    player,
    npcs,
    inGameHour,
    floatingCoins,
    buyPlot,
    setActiveModal,
  } = useGame();

  const [filterMode, setFilterMode] = useState<'all' | 'player' | 'forSale' | 'commercial'>('all');

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];

  const filteredPlots = currentCity.plots.filter((plot) => {
    if (filterMode === 'player') return plot.owner === 'player';
    if (filterMode === 'forSale') return plot.owner === null;
    if (filterMode === 'commercial')
      return (
        plot.building &&
        ['restaurant', 'market', 'hotel', 'bank', 'factory'].includes(plot.building.type)
      );
    return true;
  });

  const isNight = inGameHour < 6 || inGameHour >= 20;

  // Selected plot details
  const activePlot = currentCity.plots.find((p) => p.id === selectedPlotId);

  return (
    <div className="relative min-h-[calc(100vh-100px)] flex flex-col justify-between bg-slate-950 text-slate-100 overflow-hidden">
      {/* Dynamic City Skyline Gradient & Atmospheric Fog */}
      <div
        className={`absolute inset-0 pointer-events-none transition-colors duration-1000 ${
          isNight
            ? 'bg-[radial-gradient(ellipse_at_top,rgba(15,23,42,0.9),rgba(2,6,23,1))]'
            : 'bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.18),rgba(2,6,23,0.98))]'
        }`}
      />

      {/* Floating Cash Gain Notifications */}
      {floatingCoins.map((item) => (
        <div
          key={item.id}
          style={{
            left: `${item.x}%`,
            top: `${item.y}%`,
            color: item.color,
            backgroundColor: 'rgba(2,6,23,0.85)',
          }}
          className="pointer-events-none fixed z-50 transform -translate-x-1/2 -translate-y-1/2 animate-bounce font-mono font-black text-sm px-3 py-1 rounded-full shadow-lg border border-cyan-400/40 backdrop-blur-md"
        >
          {item.text}
        </div>
      ))}

      {/* City Top HUD: Leader, Treasury, Taxation & Fast Filters */}
      <div className="relative z-10 p-4 max-w-7xl mx-auto w-full">
        <div className="bg-slate-900/85 backdrop-blur-md p-4 rounded-2xl border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
          {/* City Identity & Mayor */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 p-[2px] shadow-lg shadow-cyan-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <Building2 className="w-6 h-6 text-cyan-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-100">{currentCity.name}</h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-cyan-950 border border-cyan-500/30 text-cyan-300">
                  {currentCity.specialization}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Prefeita: <strong className="text-slate-200">{currentCity.currentLeader.name}</strong> •{' '}
                <span className="text-emerald-400">{currentCity.currentLeader.approvalRate}% Aprovação</span>
              </p>
            </div>
          </div>

          {/* City Economic Indicators */}
          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-500">Tesouro Municipal</div>
              <div className="font-bold text-cyan-300">
                {currentCity.treasury.toLocaleString()} <span className="text-slate-400">BC</span>
              </div>
            </div>

            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-500">Imposto Comércio</div>
              <div className="font-bold text-amber-400">{currentCity.commercialTaxRate}%</div>
            </div>

            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800">
              <div className="text-[10px] text-slate-500">Habitantes</div>
              <div className="font-bold text-slate-200">{currentCity.population.toLocaleString()}</div>
            </div>

            <button
              onClick={() => setActiveModal('politics')}
              className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/30 text-cyan-300 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>Câmara da Cidade</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex items-center justify-between mt-3 gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs text-slate-500 flex items-center gap-1 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filtrar:
            </span>
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                filterMode === 'all'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({currentCity.plots.length})
            </button>
            <button
              onClick={() => setFilterMode('player')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                filterMode === 'player'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Seus Negócios ({currentCity.plots.filter((p) => p.owner === 'player').length})
            </button>
            <button
              onClick={() => setFilterMode('forSale')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                filterMode === 'forSale'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Terrenos à Venda ({currentCity.plots.filter((p) => p.owner === null).length})
            </button>
            <button
              onClick={() => setFilterMode('commercial')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                filterMode === 'commercial'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              Comércios Ativos
            </button>
          </div>

          <div className="text-xs text-slate-400 hidden sm:flex items-center gap-2">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Sua Propriedade
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Disponível
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-600 inline-block" /> Terceiros
            </span>
          </div>
        </div>
      </div>

      {/* Main Isometric Grid Canvas Container */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-4">
        {/* Isometric Grid Board */}
        <div className="relative w-full max-w-5xl py-8">
          {/* Animated Simulated Traffic & Pedestrians on Roads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredPlots.map((plot) => {
              const isSelected = selectedPlotId === plot.id;
              const isPlayerOwned = plot.owner === 'player';
              const isForSale = plot.owner === null;
              const hasBuilding = Boolean(plot.building);

              return (
                <div
                  key={plot.id}
                  onClick={() => selectPlot(plot.id)}
                  className={`group relative cursor-pointer rounded-2xl p-4 transition-all duration-300 transform hover:-translate-y-1.5 ${
                    isSelected
                      ? 'bg-slate-900/95 border-2 border-cyan-400 shadow-2xl shadow-cyan-500/30 ring-2 ring-cyan-500/20'
                      : isPlayerOwned
                      ? 'bg-gradient-to-b from-blue-950/60 to-slate-900/90 border border-blue-500/40 hover:border-blue-400'
                      : isForSale
                      ? 'bg-gradient-to-b from-emerald-950/30 to-slate-900/80 border border-emerald-500/30 hover:border-emerald-400/60'
                      : 'bg-slate-900/70 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Isometric Building Graphical Representation */}
                  <div className="relative h-32 rounded-xl bg-slate-950/80 overflow-hidden flex flex-col items-center justify-center border border-slate-800/80 mb-3 shadow-inner">
                    {/* Perspective lines */}
                    <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:12px_12px]" />

                    {hasBuilding ? (
                      <div className="relative z-10 flex flex-col items-center">
                        {/* 3D-styled Building Block */}
                        <div
                          className={`w-16 h-16 rounded-xl flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-110 ${
                            isPlayerOwned
                              ? 'bg-gradient-to-tr from-blue-600 to-cyan-400 text-white shadow-cyan-500/40'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                          }`}
                        >
                          {plot.building!.type === 'restaurant' && <Store className="w-8 h-8" />}
                          {plot.building!.type === 'market' && <Store className="w-8 h-8" />}
                          {plot.building!.type === 'factory' && <Building2 className="w-8 h-8" />}
                          {plot.building!.type === 'bank' && <DollarSign className="w-8 h-8" />}
                          {plot.building!.type === 'hotel' && <Building2 className="w-8 h-8" />}
                          {plot.building!.type === 'residence' && <Users className="w-8 h-8" />}
                          {!['restaurant', 'market', 'factory', 'bank', 'hotel', 'residence'].includes(
                            plot.building!.type
                          ) && <Building2 className="w-8 h-8" />}
                        </div>

                        {/* Tier indicator badge */}
                        <span className="mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900/90 text-cyan-300 border border-cyan-500/40">
                          Tier {plot.building!.tier} • {plot.building!.type.toUpperCase()}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-center p-2">
                        <PlusCircle className="w-8 h-8 text-emerald-400/80 mb-1 group-hover:scale-110 transition" />
                        <span className="text-xs font-bold text-emerald-300">Terreno Disponível</span>
                        <span className="text-[10px] font-mono text-emerald-500 mt-0.5">
                          {plot.price.toLocaleString()} BC
                        </span>
                      </div>
                    )}

                    {/* Customer Activity Glow */}
                    {hasBuilding && plot.building!.currentCustomers > 0 && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 bg-slate-900/90 px-1.5 py-0.5 rounded-full border border-slate-700 text-[10px] text-cyan-400">
                        <Users className="w-3 h-3" />
                        <span>{plot.building!.currentCustomers}</span>
                      </div>
                    )}
                  </div>

                  {/* Plot Header Info */}
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-100 group-hover:text-cyan-300 transition truncate">
                        {hasBuilding ? plot.building!.name : plot.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-slate-500" />
                        <span>{plot.district}</span>
                      </p>
                    </div>

                    {isPlayerOwned && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-900/80 text-blue-200 border border-blue-500/40">
                        SEU
                      </span>
                    )}
                  </div>

                  {/* Financial / Operational Metrics */}
                  {hasBuilding && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800 text-xs font-mono space-y-1 text-slate-300">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Faturamento:</span>
                        <span className="text-emerald-400 font-bold">
                          +{plot.building!.dailyRevenue.toLocaleString()} BC
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Estoque:</span>
                        <span>
                          {plot.building!.stock}/{plot.building!.maxStock} un
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Quick Action Footer */}
                  <div className="mt-3 pt-2 flex items-center justify-between gap-2">
                    {hasBuilding ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          selectPlot(plot.id);
                          setCameraLevel('BUILDING');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-cyan-300 transition border border-slate-700"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Gerenciar</span>
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          buyPlot(plot.id);
                        }}
                        disabled={player.blueCoins < plot.price}
                        className={`w-full py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${
                          player.blueCoins >= plot.price
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>Comprar Terreno</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Plot Drawer (Level 3 Quick Peek) */}
      {activePlot && (
        <div className="relative z-20 bg-slate-900/95 border-t border-cyan-500/30 p-4 max-w-7xl mx-auto w-full rounded-t-3xl shadow-2xl backdrop-blur-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-slate-100">
                    {activePlot.building ? activePlot.building.name : activePlot.name}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {activePlot.district}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Proprietário:{' '}
                  <strong className="text-slate-200">
                    {activePlot.owner === 'player'
                      ? 'Você (Sua Empresa)'
                      : activePlot.owner === 'city'
                      ? 'Governo Municipal'
                      : activePlot.owner
                      ? 'NPC Proprietário'
                      : 'Disponível para Compra'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {activePlot.building ? (
                <>
                  <button
                    onClick={() => setCameraLevel('BUILDING')}
                    className="flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition border border-slate-700"
                  >
                    Painel do Edifício (Nível 3)
                  </button>

                  <button
                    onClick={() => setCameraLevel('INTERIOR')}
                    className="flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-lg shadow-cyan-500/30 transition flex items-center justify-center gap-1.5"
                  >
                    <span>Entrar no Interior (Nível 4)</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => buyPlot(activePlot.id)}
                  disabled={player.blueCoins < activePlot.price}
                  className="px-6 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg transition"
                >
                  Adquirir Terreno por {activePlot.price.toLocaleString()} BC
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
