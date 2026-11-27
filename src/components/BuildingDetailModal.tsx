import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { BuildingType } from '../types/game';
import {
  X,
  Store,
  Building2,
  DollarSign,
  TrendingUp,
  Users,
  Package,
  Layers,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  UserPlus,
  Trash2,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';

export const BuildingDetailModal: React.FC = () => {
  const {
    cities,
    selectedCityId,
    selectedPlotId,
    selectPlot,
    setCameraLevel,
    player,
    npcs,
    upgradeBuilding,
    adjustBuildingSettings,
    hireNpc,
    fireNpc,
    restockBuilding,
    collectDirectProfits,
    constructBuilding,
  } = useGame();

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];
  const plot = currentCity.plots.find((p) => p.id === selectedPlotId);

  // Construction Form State
  const [buildType, setBuildType] = useState<BuildingType>('restaurant');
  const [buildName, setBuildName] = useState<string>('');
  const [showHireModal, setShowHireModal] = useState<boolean>(false);

  if (!plot) return null;

  const isPlayerOwned = plot.owner === 'player';
  const building = plot.building;

  // Available candidate NPCs for hiring
  const availableNpcs = npcs.filter(
    (npc) => !building?.employees.some((e) => e.npcId === npc.id)
  );

  return (
    <div className="relative min-h-[calc(100vh-100px)] p-4 sm:p-6 bg-slate-950 text-slate-100 flex flex-col items-center">
      {/* Container */}
      <div className="w-full max-w-4xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl backdrop-blur-md">
        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 p-[2px] shadow-lg shadow-cyan-500/30">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <Store className="w-6 h-6 text-cyan-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-100">
                  {building ? building.name : plot.name}
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-blue-950 border border-blue-500/40 text-blue-300">
                  CÂMERA NÍVEL 3: GESTÃO DO LOTE
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentCity.name} • {plot.district} • Tamanho: {plot.size}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCameraLevel('GAME_3D')}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 transition flex items-center gap-1.5 shadow"
            >
              <span>🎮 Voltar ao Jogo 3D</span>
            </button>
            {building && (
              <button
                onClick={() => setCameraLevel('INTERIOR')}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-lg shadow-cyan-500/20 transition flex items-center gap-1.5"
              >
                <span>Entrar no Interior</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setCameraLevel('GAME_3D')}
              title="Fechar e Voltar ao Jogo 3D"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Case A: Empty Plot — Construction Mode */}
        {!building && (
          <div className="py-8">
            <div className="text-center max-w-lg mx-auto mb-8">
              <h3 className="text-lg font-bold text-slate-100">O que você deseja construir neste terreno?</h3>
              <p className="text-xs text-slate-400 mt-1">
                Escolha o segmento do seu negócio para iniciar as obras e contratar os primeiros NPCs de Blue City.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {[
                { type: 'restaurant', label: 'Restaurante / Bistrô', cost: 35000, icon: '🍔', desc: 'Consumo diário recorrente de NPCs.' },
                { type: 'market', label: 'Supermercado / Loja', cost: 42000, icon: '🛒', desc: 'Alto volume de vendas de bens essenciais.' },
                { type: 'factory', label: 'Fábrica Tecnológica', cost: 65000, icon: '🏭', desc: 'Produz peças mecânicas e eletrônicos.' },
                { type: 'bank', label: 'Banco / Escritório', cost: 85000, icon: '🏦', desc: 'Operações financeiras e custódia de BC.' },
                { type: 'hotel', label: 'Hotel & Resort', cost: 75000, icon: '🏨', desc: 'Atrai turistas de outras cidades da ilha.' },
                { type: 'residence', label: 'Condomínio Residencial', cost: 48000, icon: '🏠', desc: 'Aluguel contínuo para cidadãos NPCs.' },
                { type: 'church', label: 'Igreja / Templo', cost: 120000, icon: '⛪', desc: 'Fé, sermões automáticos e apoio à comunidade.' },
              ].map((opt) => (
                <div
                  key={opt.type}
                  onClick={() => setBuildType(opt.type as BuildingType)}
                  className={`cursor-pointer p-4 rounded-2xl border transition ${
                    buildType === opt.type
                      ? 'bg-cyan-950/60 border-cyan-400 shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-2xl mb-2">{opt.icon}</div>
                  <div className="font-bold text-sm text-slate-200">{opt.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{opt.desc}</div>
                  <div className="mt-3 text-xs font-mono font-bold text-cyan-300">
                    Custo: {opt.cost.toLocaleString()} BC
                  </div>
                </div>
              ))}
            </div>

            {/* Name Input & Build Action */}
            <div className="max-w-md mx-auto flex flex-col gap-3">
              <input
                type="text"
                value={buildName}
                onChange={(e) => setBuildName(e.target.value)}
                placeholder="Ex: Blue Café Deluxe, Restaurante Central, etc."
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 focus:outline-none focus:border-cyan-400"
              />
              <button
                onClick={() => {
                  constructBuilding(plot.id, buildType, buildName);
                }}
                disabled={player.blueCoins < 35000}
                className="w-full py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-xl shadow-cyan-500/30 transition disabled:opacity-50"
              >
                Iniciar Construção Imediata
              </button>
            </div>
          </div>
        )}

        {/* Case B: Established Building Active Controls */}
        {building && (
          <div className="space-y-6 pt-6">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-mono">Faturamento Diário</div>
                <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                  +{building.dailyRevenue.toLocaleString()} <span className="text-xs text-slate-400">BC</span>
                </div>
                {isPlayerOwned && building.dailyRevenue > 0 && (
                  <button
                    onClick={() => collectDirectProfits(plot.id)}
                    className="mt-2 text-[10px] font-bold text-emerald-300 hover:underline flex items-center gap-1"
                  >
                    <DollarSign className="w-3 h-3" /> Coletar Caixa
                  </button>
                )}
              </div>

              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-mono">Estoque Disponível</div>
                <div className="text-lg font-black font-mono text-cyan-300 mt-0.5">
                  {building.stock} / {building.maxStock} <span className="text-xs text-slate-400">un</span>
                </div>
                {isPlayerOwned && (
                  <button
                    onClick={() => restockBuilding(plot.id)}
                    className="mt-2 text-[10px] font-bold text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Reabastecer
                  </button>
                )}
              </div>

              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-mono">Equipe Contratada</div>
                <div className="text-lg font-black font-mono text-indigo-300 mt-0.5">
                  {building.employees.length} / {building.maxEmployees} <span className="text-xs text-slate-400">NPCs</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1">Produtividade 1.25x</div>
              </div>

              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-mono">Nível Tecnológico</div>
                <div className="text-lg font-black font-mono text-purple-300 mt-0.5">
                  Tier {building.tier} de 4
                </div>
                {isPlayerOwned && building.tier < 4 && (
                  <button
                    onClick={() => upgradeBuilding(plot.id)}
                    className="mt-2 text-[10px] font-bold text-purple-400 hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Fazer Upgrade
                  </button>
                )}
              </div>
            </div>

            {/* Management & Commercial Sliders */}
            {isPlayerOwned && (
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-200">Preço Unitário do Produto</label>
                    <span className="font-mono text-xs font-bold text-cyan-400">{building.unitPrice} BC</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="300"
                    step="5"
                    value={building.unitPrice}
                    onChange={(e) =>
                      adjustBuildingSettings(plot.id, parseInt(e.target.value), building.marketingLevel)
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>Econômico (Mais clientes)</span>
                    <span>Premium (Maior margem)</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-200">Campanha de Publicidade</label>
                    <span className="font-mono text-xs font-bold text-cyan-400">
                      Nível {building.marketingLevel} / 5
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="1"
                    value={building.marketingLevel}
                    onChange={(e) =>
                      adjustBuildingSettings(plot.id, building.unitPrice, parseInt(e.target.value))
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>Boca a boca</span>
                    <span>Outdoors Holográficos</span>
                  </div>
                </div>
              </div>
            )}

            {/* Hired Employees & Staff Directory */}
            <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-sm text-slate-200">Quadro de Funcionários (Blue NPCs)</h4>
                  <p className="text-xs text-slate-400">
                    NPCs contratados recebem salários diários e aceleram as vendas do seu negócio.
                  </p>
                </div>
                {isPlayerOwned && building.employees.length < building.maxEmployees && (
                  <button
                    onClick={() => setShowHireModal(!showHireModal)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 transition flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Contratar NPC</span>
                  </button>
                )}
              </div>

              {/* Employees List */}
              <div className="space-y-2">
                {building.employees.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-500">
                    Nenhum funcionário alocado ainda. Contrate NPCs para aumentar a satisfação dos clientes.
                  </div>
                ) : (
                  building.employees.map((emp) => (
                    <div
                      key={emp.npcId}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-900/80 border border-slate-800"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center font-bold text-slate-200">
                          {emp.name[0]}
                        </div>
                        <div>
                          <div className="font-bold text-xs text-slate-200">{emp.name}</div>
                          <div className="text-[11px] text-slate-400">{emp.role}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono">
                        <span className="text-slate-400">Salário: {emp.wage} BC/dia</span>
                        <span className="text-emerald-400">Produtividade: {emp.productivity.toFixed(1)}x</span>
                        {isPlayerOwned && (
                          <button
                            onClick={() => fireNpc(plot.id, emp.npcId)}
                            title="Demitir funcionário"
                            className="p-1 rounded text-red-400 hover:bg-red-950/40 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Hire Candidates Drawer */}
              {showHireModal && (
                <div className="mt-4 pt-4 border-t border-slate-800">
                  <h5 className="text-xs font-bold text-cyan-400 mb-2">Candidatos Disponíveis para Contratação:</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableNpcs.slice(0, 4).map((npc) => (
                      <div
                        key={npc.id}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-200">{npc.name}</div>
                          <div className="text-[10px] text-slate-400">{npc.profession}</div>
                          <div className="text-[10px] font-mono text-cyan-400">
                            Pretensão: {Math.round(npc.salary / 24)} BC/dia
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            hireNpc(plot.id, npc.id, npc.profession);
                            setShowHireModal(false);
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                        >
                          Admitir
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
