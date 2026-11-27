import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import {
  ArrowLeft,
  Store,
  DollarSign,
  Users,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  MessageSquare,
  Package,
  Layers,
  CheckCircle2,
} from 'lucide-react';

interface AnimatedCustomer {
  id: string;
  name: string;
  avatar: string;
  x: number; // percentage in room
  y: number;
  targetStation: 'shelf' | 'counter' | 'exit' | 'table';
  carryingItem: boolean;
  thoughtBubble: string;
}

export const InteriorView: React.FC = () => {
  const {
    cities,
    selectedCityId,
    selectedPlotId,
    setCameraLevel,
    npcs,
    restockBuilding,
    collectDirectProfits,
    triggerCoinSound,
  } = useGame();

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];
  const plot = currentCity.plots.find((p) => p.id === selectedPlotId);
  const building = plot?.building;

  const [activeSpeech, setActiveSpeech] = useState<string | null>(null);
  const [decorTier, setDecorTier] = useState<number>(building?.decorLevel || 1);

  // Simulated walking customers inside the building
  const [customers, setCustomers] = useState<AnimatedCustomer[]>([
    {
      id: 'cust-1',
      name: 'Maria Blue',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
      x: 35,
      y: 45,
      targetStation: 'shelf',
      carryingItem: true,
      thoughtBubble: 'Os preços aqui estão bem convidativos!',
    },
    {
      id: 'cust-2',
      name: 'Carlos Blue',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      x: 65,
      y: 60,
      targetStation: 'counter',
      carryingItem: true,
      thoughtBubble: 'Vou levar para o jantar.',
    },
    {
      id: 'cust-3',
      name: 'Thiago Blue',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=200&q=80',
      x: 20,
      y: 70,
      targetStation: 'table',
      carryingItem: false,
      thoughtBubble: 'Atendimento nota 10 neste estabelecimento.',
    },
  ]);

  // Subtle wandering movement animation for customers
  useEffect(() => {
    const interval = setInterval(() => {
      setCustomers((prev) =>
        prev.map((c) => {
          const deltaX = (Math.random() - 0.5) * 6;
          const deltaY = (Math.random() - 0.5) * 6;
          const newX = Math.min(85, Math.max(15, c.x + deltaX));
          const newY = Math.min(80, Math.max(25, c.y + deltaY));
          return { ...c, x: newX, y: newY };
        })
      );
    }, 2400);

    return () => clearInterval(interval);
  }, []);

  if (!plot || !building) {
    return (
      <div className="p-8 text-center text-slate-400">
        Nenhum edifício selecionado para visualização de interior.
      </div>
    );
  }

  const isRestaurant = building.type === 'restaurant';
  const isMarket = building.type === 'market';
  const isFactory = building.type === 'factory';
  const isBank = building.type === 'bank';

  return (
    <div className="relative min-h-[calc(100vh-100px)] p-4 sm:p-6 bg-slate-950 text-slate-100 flex flex-col items-center">
      {/* Container */}
      <div className="w-full max-w-5xl bg-slate-900/90 border border-cyan-500/30 rounded-3xl p-6 shadow-2xl backdrop-blur-md">
        {/* Navigation & Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCameraLevel('GAME_3D')}
              className="px-3 py-2 rounded-xl bg-cyan-950/90 border border-cyan-500/40 text-cyan-300 text-xs font-black hover:bg-cyan-900 transition flex items-center gap-1 shadow"
              title="Sair para as Ruas 3D de Blue City"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>🎮 Ruas 3D</span>
            </button>
            <button
              onClick={() => setCameraLevel('BUILDING')}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition text-xs font-semibold"
              title="Painel de Gestão"
            >
              Gestão
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-100">
                  {building.name} — Visão Interna
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-emerald-950 border border-emerald-500/40 text-emerald-300">
                  CÂMERA NÍVEL 4: INTERIOR
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentCity.name} • Balcões, Estoque & Clientes em Tempo Real
              </p>
            </div>
          </div>

          {/* Quick Interior Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                restockBuilding(plot.id);
                triggerCoinSound();
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-900 transition flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Repor Prateleiras</span>
            </button>

            <button
              onClick={() => collectDirectProfits(plot.id)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-950 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-900 transition flex items-center gap-1.5"
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Coletar Caixa (+{building.dailyRevenue.toLocaleString()} BC)</span>
            </button>
          </div>
        </div>

        {/* 3D-Like Isometric Floorplan Simulation */}
        <div className="relative my-6 h-[440px] rounded-3xl bg-slate-950 border border-cyan-500/20 overflow-hidden shadow-inner flex items-center justify-center">
          {/* Isometric Tile Floor Grid */}
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#38bdf8_1.5px,transparent_1.5px)] [background-size:24px_24px]" />

          {/* Neon Ceiling Lights / Ambient Overhead Strip */}
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-cyan-400 to-transparent opacity-80" />

          {/* Interior Stations & Props depending on building type */}

          {/* Station 1: Cashier & Checkout Counter */}
          <div className="absolute top-12 left-10 p-4 rounded-2xl bg-slate-900/90 border border-cyan-500/40 shadow-xl flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-950 flex items-center justify-center text-cyan-400 font-bold">
              💳
            </div>
            <div>
              <div className="text-xs font-bold text-slate-200">Caixa Registradora & Terminal</div>
              <div className="text-[10px] text-emerald-400 font-mono">
                Atendente: {building.employees[0]?.name || 'Auto-atendimento IA'}
              </div>
            </div>
          </div>

          {/* Station 2: Product Shelves or Dining Area or Assembly Line */}
          {isMarket && (
            <>
              {/* Product Shelves Aisle 1 */}
              <div className="absolute top-36 left-1/4 p-3 rounded-2xl bg-slate-900/80 border border-slate-700 w-44 shadow-lg">
                <div className="flex justify-between items-center text-[11px] font-bold text-cyan-300 mb-1">
                  <span>Prateleira Alpha</span>
                  <span className="text-[10px] text-slate-400">{building.stock} un</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 transition-all"
                    style={{ width: `${(building.stock / building.maxStock) * 100}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 mt-1">Alimentos, Bebidas & Eletrônicos</div>
              </div>

              {/* Product Shelves Aisle 2 */}
              <div className="absolute top-36 right-1/4 p-3 rounded-2xl bg-slate-900/80 border border-slate-700 w-44 shadow-lg">
                <div className="flex justify-between items-center text-[11px] font-bold text-cyan-300 mb-1">
                  <span>Gôndola Promocional</span>
                  <span className="text-[10px] text-emerald-400">{building.unitPrice} BC</span>
                </div>
                <div className="text-[10px] text-slate-400">Produtos Importados de Blue Industrial</div>
              </div>
            </>
          )}

          {isRestaurant && (
            <>
              {/* Kitchen Station */}
              <div className="absolute top-12 right-12 p-4 rounded-2xl bg-slate-900/90 border border-amber-500/40 shadow-xl flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-950 flex items-center justify-center text-amber-400 font-bold">
                  🍳
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">Cozinha & Fogão Industrial</div>
                  <div className="text-[10px] text-amber-300 font-mono">
                    Chef: {building.employees[0]?.name || 'Chef Executivo'}
                  </div>
                </div>
              </div>

              {/* Dining Tables */}
              <div className="absolute bottom-16 left-1/4 w-28 h-28 rounded-full border-2 border-dashed border-cyan-500/30 flex items-center justify-center bg-slate-900/50">
                <div className="w-16 h-16 rounded-full bg-cyan-950/60 border border-cyan-500/40 flex items-center justify-center text-xs font-bold text-cyan-300">
                  Mesa VIP 1
                </div>
              </div>

              <div className="absolute bottom-16 right-1/4 w-28 h-28 rounded-full border-2 border-dashed border-cyan-500/30 flex items-center justify-center bg-slate-900/50">
                <div className="w-16 h-16 rounded-full bg-cyan-950/60 border border-cyan-500/40 flex items-center justify-center text-xs font-bold text-cyan-300">
                  Mesa VIP 2
                </div>
              </div>
            </>
          )}

          {/* Station 3: Backroom Storage Warehouse */}
          <div className="absolute bottom-6 right-10 p-3 rounded-2xl bg-slate-900/80 border border-slate-700 flex items-center gap-2.5">
            <Package className="w-5 h-5 text-indigo-400" />
            <div>
              <div className="text-xs font-bold text-slate-200">Armazém dos Fundos</div>
              <div className="text-[10px] text-slate-400">
                Capacidade: {building.maxStock} caixas
              </div>
            </div>
          </div>

          {/* Walking Animated Customers inside the venue */}
          {customers.map((cust) => (
            <div
              key={cust.id}
              onClick={() => setActiveSpeech(`${cust.name}: "${cust.thoughtBubble}"`)}
              style={{ left: `${cust.x}%`, top: `${cust.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group transition-all duration-1000 z-20"
            >
              {/* NPC Thought Bubble on Hover */}
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-950 border border-cyan-500/50 text-[10px] text-cyan-200 px-2 py-1 rounded-lg whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition pointer-events-none">
                {cust.thoughtBubble}
              </div>

              {/* NPC Avatar Circle with Carrying Indicator */}
              <div className="relative">
                <img
                  src={cust.avatar}
                  alt={cust.name}
                  className="w-10 h-10 rounded-full border-2 border-cyan-400 object-cover shadow-lg shadow-cyan-500/30 group-hover:scale-110 transition"
                />
                {cust.carryingItem && (
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-[9px] text-white">
                    🛍️
                  </div>
                )}
              </div>

              <div className="text-[10px] font-bold text-slate-300 text-center mt-1 truncate max-w-[80px]">
                {cust.name}
              </div>
            </div>
          ))}
        </div>

        {/* Speech Modal / Customer Interaction */}
        {activeSpeech && (
          <div className="mb-4 p-3.5 rounded-2xl bg-slate-950 border border-cyan-500/40 flex items-center justify-between gap-3 text-xs text-cyan-300">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-cyan-400" />
              <span>{activeSpeech}</span>
            </div>
            <button
              onClick={() => setActiveSpeech(null)}
              className="text-slate-400 hover:text-slate-200 text-xs"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Live Interior Performance Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <Users className="w-5 h-5 text-cyan-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-mono">Clientes no Recinto</div>
              <div className="text-sm font-bold text-slate-200">{customers.length} presentes agora</div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-emerald-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-mono">Total de Itens Vendidos</div>
              <div className="text-sm font-bold text-emerald-400">{building.totalSold.toLocaleString()} un</div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-mono">Avaliação da Clientela</div>
              <div className="text-sm font-bold text-purple-300">{building.satisfactionRating} ★★★★★</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
