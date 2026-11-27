import React from 'react';
import { useGame } from '../context/GameContext';
import { City } from '../types/game';
import { Globe, Users, TrendingUp, ShieldAlert, ArrowRight, Anchor, Cpu, Building2, Trees, Sparkles } from 'lucide-react';

export const WorldMap: React.FC = () => {
  const { cities, selectCity, setCameraLevel, tradeRoutes, askBlueMind } = useGame();

  const handleCityClick = (cityId: string) => {
    selectCity(cityId);
    setCameraLevel('CITY');
  };

  const totalPop = cities.reduce((acc, c) => acc + c.population, 0);
  const totalGdp = cities.reduce((acc, c) => acc + c.gdp, 0);

  return (
    <div className="relative min-h-[calc(100vh-100px)] p-4 sm:p-6 bg-slate-950 text-slate-100 flex flex-col justify-between">
      {/* Background Grid & Island Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_40%,rgba(14,165,233,0.15),rgba(2,6,23,0.95))] pointer-events-none" />

      {/* Header Info Banner */}
      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900/80 backdrop-blur-md p-4 rounded-2xl border border-cyan-500/30 shadow-xl shadow-cyan-950/20">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-xl font-black bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
              ARQUIPÉLAGO DE BLUE WORLD
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-blue-950 border border-blue-500/40 text-blue-300">
              CÂMERA NÍVEL 1: MAPA GERAL
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Selecione uma região ou cidade para aproximar a câmera isométrica urbana.
          </p>
        </div>

        {/* Global Macro Indicators */}
        <div className="flex items-center gap-4 text-xs font-mono">
          <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase">População Total</div>
              <div className="font-bold text-slate-200">{totalPop.toLocaleString()} NPCs</div>
            </div>
          </div>

          <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase">PIB Combinado</div>
              <div className="font-bold text-emerald-300">{totalGdp.toLocaleString()} BC</div>
            </div>
          </div>

          <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-slate-800 hidden lg:flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-purple-400" />
            <div>
              <div className="text-[10px] text-slate-500 uppercase">Jurisdição</div>
              <div className="font-bold text-purple-300">Blue World Boss</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Interactive Island Map Canvas */}
      <div className="relative z-10 my-6 flex-1 min-h-[520px] rounded-3xl bg-slate-900/60 border border-slate-800/80 p-6 flex items-center justify-center overflow-hidden">
        {/* Deep Ocean stylized texture */}
        <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#0284c7_1px,transparent_1px)] [background-size:24px_24px]" />

        {/* Island Graphic SVG */}
        <div className="relative w-full max-w-4xl h-[460px] flex items-center justify-center">
          <svg className="w-full h-full filter drop-shadow-[0_20px_40px_rgba(2,132,199,0.25)]" viewBox="0 0 100 100">
            <defs>
              <linearGradient id="islandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="40%" stopColor="#032541" />
                <stop offset="80%" stopColor="#02416d" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
              <linearGradient id="coastGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Coral Reefs / Shallow Waters Glow */}
            <path
              d="M 18,30 Q 35,12 60,14 Q 85,18 90,35 Q 92,60 80,78 Q 65,92 40,88 Q 15,82 12,58 Z"
              fill="none"
              stroke="url(#coastGrad)"
              strokeWidth="3.5"
              strokeDasharray="2 1.5"
              className="animate-pulse"
            />

            {/* Main Landmass of Blue World */}
            <path
              d="M 20,32 Q 35,15 58,16 Q 82,20 86,37 Q 88,60 76,76 Q 62,88 38,84 Q 16,78 14,56 Z"
              fill="url(#islandGrad)"
              stroke="#38bdf8"
              strokeWidth="0.8"
            />

            {/* Regional biomes & topography lines */}
            <path
              d="M 30,35 Q 45,28 65,30 Q 75,45 68,60 Q 50,70 32,58 Z"
              fill="#082f49"
              fillOpacity="0.6"
              stroke="#0ea5e9"
              strokeWidth="0.4"
            />

            {/* Mountain ranges & valleys */}
            <path
              d="M 38,40 Q 48,32 58,35 Q 52,50 42,48 Z"
              fill="#0c4a6e"
              fillOpacity="0.5"
            />

            {/* Trade Route Navigation Lines */}
            {tradeRoutes.map((route, idx) => {
              const from = cities.find((c) => c.id === route.fromCityId);
              const to = cities.find((c) => c.id === route.toCityId);
              if (!from || !to) return null;
              return (
                <g key={route.id || idx}>
                  <line
                    x1={from.islandCoordinates.x}
                    y1={from.islandCoordinates.y}
                    x2={to.islandCoordinates.x}
                    y2={to.islandCoordinates.y}
                    stroke="#10b981"
                    strokeWidth="0.6"
                    strokeDasharray="2 1"
                    className="opacity-70"
                  />
                  <circle
                    cx={(from.islandCoordinates.x + to.islandCoordinates.x) / 2}
                    cy={(from.islandCoordinates.y + to.islandCoordinates.y) / 2}
                    r="1"
                    fill="#34d399"
                    className="animate-ping"
                  />
                </g>
              );
            })}
          </svg>

          {/* Interactive City Nodes on Island */}
          {cities.map((city: City) => {
            const isCapital = city.id === 'blue-city';
            return (
              <div
                key={city.id}
                onClick={() => handleCityClick(city.id)}
                style={{
                  left: `${city.islandCoordinates.x}%`,
                  top: `${city.islandCoordinates.y}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
              >
                {/* Ping rings */}
                <div
                  className="absolute -inset-2 rounded-full opacity-60 animate-ping"
                  style={{ backgroundColor: city.ambientColor }}
                />

                {/* City Icon Marker */}
                <div
                  className={`relative z-10 w-9 h-9 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-125 border-2 ${
                    isCapital
                      ? 'border-yellow-400 bg-gradient-to-tr from-blue-900 to-sky-500 shadow-sky-500/50'
                      : 'border-cyan-400/80 bg-slate-900/90 shadow-cyan-500/30'
                  }`}
                >
                  {city.id === 'blue-city' && <Building2 className="w-5 h-5 text-yellow-300" />}
                  {city.id === 'blue-beach' && <Trees className="w-5 h-5 text-cyan-300" />}
                  {city.id === 'blue-industrial' && <Cpu className="w-5 h-5 text-blue-300" />}
                  {city.id === 'blue-island' && <Anchor className="w-5 h-5 text-emerald-300" />}
                  {city.id === 'blue-capital' && <ShieldAlert className="w-5 h-5 text-indigo-300" />}
                  {city.id === 'blue-metropolis' && <Sparkles className="w-5 h-5 text-purple-300" />}
                </div>

                {/* Floating City Card Label */}
                <div className="absolute top-12 left-1/2 -translate-x-1/2 w-48 pointer-events-none group-hover:pointer-events-auto bg-slate-950/95 border border-cyan-500/40 p-2.5 rounded-xl shadow-2xl opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-200 z-20">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-extrabold text-xs text-cyan-300 truncate">{city.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                      Entrar
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{city.specialization}</div>
                  <div className="mt-1.5 pt-1.5 border-t border-slate-800 flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Pop: {city.population.toLocaleString()}</span>
                    <span className="text-emerald-400">PIB: {(city.gdp / 1000).toFixed(0)}k</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom City Cards Grid */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {cities.map((city) => (
          <div
            key={city.id}
            onClick={() => handleCityClick(city.id)}
            className="cursor-pointer group p-3 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-cyan-400/60 transition shadow-lg hover:shadow-cyan-950/40"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-xs text-slate-200 group-hover:text-cyan-300 transition truncate">
                {city.name}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-1 transition" />
            </div>
            <div className="text-[11px] text-slate-400 line-clamp-1">{city.tagline}</div>
            <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>{city.plots.filter((p) => p.owner === 'player').length} Terrenos Seus</span>
              <span className="text-cyan-400">{city.satisfaction}% Satisfação</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
