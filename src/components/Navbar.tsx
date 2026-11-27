import React from 'react';
import { useGame } from '../context/GameContext';
import { getDayCycle } from '../game3d/dayCycle';
import { getWeather, getTemperature, WEATHER_LABEL, WEATHER_ICON } from '../game3d/weather';
import {
  Globe,
  Building2,
  Store,
  Sparkles,
  Users,
  Vote,
  Truck,
  Newspaper,
  Moon,
  Volume2,
  VolumeX,
  Play,
  Pause,
  FastForward,
  User,
  Layers,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    cameraLevel,
    setCameraLevel,
    selectedCityId,
    selectedPlotId,
    cities,
    player,
    inGameHour,
    inGameDay,
    isPaused,
    gameSpeed,
    togglePause,
    setGameSpeed,
    soundEnabled,
    toggleSound,
    setActiveModal,
    simulateOfflineProgress,
    currentUser,
    citizenId,
    isGoogleAuthenticated,
    signInGoogle,
  } = useGame();

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];
  const currentPlot = currentCity.plots.find((p) => p.id === selectedPlotId);

  const isNight = getDayCycle(inGameHour).nightFactor >= 0.55;
  const weather = getWeather(selectedCityId || 'blue-city', inGameDay || 0, inGameHour);
  const temperature = getTemperature(inGameHour, weather);

  return (
    <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-cyan-500/20 text-slate-100 shadow-lg shadow-cyan-950/20">
      {/* Top Bar: Brand, World Clock, Wealth & Quick Modals */}
      <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Status */}
        <div className="flex items-center gap-3">
          <div className="relative group cursor-pointer" onClick={() => setCameraLevel('WORLD')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-cyan-500 to-sky-400 p-[2px] shadow-lg shadow-cyan-500/30">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <span className="text-xl font-black bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                  BW
                </span>
              </div>
            </div>
            <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950 animate-pulse" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-lg tracking-wider bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
                BLUE WORLD
              </h1>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                PERSISTENTE 24/7
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              jogo de Sociedade & Economia Virtual
            </p>
          </div>
        </div>

        {/* In-Game Time & World Speed */}
        <div className="flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-xl border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            {isNight ? (
              <Moon className="w-4 h-4 text-indigo-400" />
            ) : (
              <span className="text-amber-400">☀️</span>
            )}
            <span className="font-mono font-medium text-cyan-300">
              Dia {inGameDay} • {inGameHour.toString().padStart(2, '0')}:00h
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300" title={`${WEATHER_LABEL[weather]} — ${temperature}°C`}>
            <span>{WEATHER_ICON[weather]}</span>
            <span className="font-mono text-cyan-300">{temperature}°C</span>
          </div>

          <div className="h-4 w-[1px] bg-slate-700 mx-1" />

          {/* Speed Controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={togglePause}
              title={isPaused ? 'Continuar' : 'Pausar'}
              className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
            >
              {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setGameSpeed(gameSpeed === 1 ? 2 : gameSpeed === 2 ? 5 : 1)}
              title="Velocidade de jogo"
              className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold transition ${
                gameSpeed > 1
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {gameSpeed}x
            </button>
          </div>
        </div>

        {/* Player Wealth (Blue Coins) & Offline Boost */}
        <div className="flex items-center gap-3">
          {/* Offline Simulation Trigger */}
          <button
            onClick={() => simulateOfflineProgress(8)}
            title="Ver o que aconteceu no mundo persistente durante 8 horas de ausência"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-900/60 to-purple-900/60 hover:from-indigo-800 hover:to-purple-800 border border-indigo-500/40 text-indigo-200 shadow-sm transition active:scale-95"
          >
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden md:inline">Ver 8h Offline</span>
            <span className="md:hidden">8h Off</span>
          </button>

          {/* Blue Coin Display */}
          <div
            onClick={() => setActiveModal('profile')}
            className="cursor-pointer group flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-cyan-950/70 border border-cyan-500/30 hover:border-cyan-400/60 transition shadow-inner"
          >
            <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-blue-500 to-cyan-400 flex items-center justify-center font-bold text-slate-950 text-xs shadow-md shadow-cyan-500/50">
              🔵
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-medium leading-none">BLUE COIN</div>
              <div className="text-sm font-black font-mono tracking-tight text-cyan-300 group-hover:text-cyan-200">
                {player.blueCoins.toLocaleString()} <span className="text-[11px] text-cyan-500 font-normal">BC</span>
              </div>
            </div>
          </div>

          {/* Google Auth / cidadão ID Passport Button */}
          {isGoogleAuthenticated ? (
            <button
              onClick={() => setActiveModal('profile')}
              title={`Conta Única Verificada: ${citizenId}`}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 hover:border-emerald-400 text-xs text-slate-200 transition shadow"
            >
              <img
                src={currentUser?.photoURL || player.avatar}
                alt={player.name}
                className="w-5 h-5 rounded-full object-cover border border-emerald-400"
              />
              <span className="font-mono text-cyan-300 font-bold text-[11px]">{citizenId}</span>
              {player.isFounder && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 font-black flex items-center gap-1">
                  <span>👑</span> <span>FUNDADOR</span>
                </span>
              )}
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setActiveModal('profile')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 hover:border-cyan-400 text-xs text-slate-200 transition"
              >
                <span className="text-amber-400 text-xs">👑</span>
                <span className="font-bold text-slate-200 text-xs">{player.name}</span>
                <span className="text-[10px] font-mono text-cyan-400 hidden sm:inline">({player.corporateBrand})</span>
              </button>
              <button
                onClick={signInGoogle}
                title="Entrar com Google para validar conta única e ID de cidadão"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-black transition shadow-lg shadow-cyan-500/25 active:scale-95"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                  <path
                    fill="#ffffff"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#ffffff"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
                <span className="hidden sm:inline">Google ID</span>
              </button>
            </div>
          )}

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Silenciar Áudio' : 'Ativar Efeitos Sonoros'}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 transition"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </div>

      {/* Bottom Bar: Multi-tier Camera Hierarchy + Primary System Hubs */}
      <div className="bg-slate-900/60 border-t border-slate-800/80 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        {/* Camera Breadcrumb (Prompt Section 9: Mapa -> Cidade -> Bairro/Edifício -> Interior) */}
        <div className="flex items-center gap-1.5 text-xs text-slate-300">
          <span className="text-slate-500 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" /> Modo:
          </span>

          {/* Level 0: 3D Open World Game */}
          <button
            onClick={() => setCameraLevel('GAME_3D')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition shadow-sm ${
              cameraLevel === 'GAME_3D'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black shadow-cyan-500/40 ring-1 ring-cyan-300'
                : 'bg-slate-800 text-cyan-300 hover:bg-slate-700 hover:text-cyan-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>🎮 Jogo 3D PC/Web</span>
          </button>

          <span className="text-slate-600">|</span>

          {/* Level 1: World Map */}
          <button
            onClick={() => setCameraLevel('WORLD')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition ${
              cameraLevel === 'WORLD'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/50'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>1. Mapa</span>
          </button>

          <span className="text-slate-600">/</span>

          {/* Level 2: City */}
          <button
            onClick={() => setCameraLevel('CITY')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition ${
              cameraLevel === 'CITY'
                ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-500/50'
                : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>2. Cidade Isométrica</span>
          </button>

          {currentPlot && (
            <>
              <span className="text-slate-600">/</span>
              {/* Level 3: Plot/Building */}
              <button
                onClick={() => setCameraLevel('BUILDING')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition ${
                  cameraLevel === 'BUILDING'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/50'
                    : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span className="truncate max-w-[120px]">{currentPlot.name}</span>
              </button>
            </>
          )}

          {currentPlot?.building && (
            <>
              <span className="text-slate-600">/</span>
              {/* Level 4: Interior */}
              <button
                onClick={() => setCameraLevel('INTERIOR')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition ${
                  cameraLevel === 'INTERIOR'
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/50'
                    : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>4. Interior: {currentPlot.building.name}</span>
              </button>
            </>
          )}
        </div>

        {/* Feature Hub Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          <button
            onClick={() => setActiveModal('blueMind')}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-950 to-blue-900 border border-cyan-500/40 text-cyan-300 hover:border-cyan-300 transition shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin-slow" />
            <span>BLUE MIND (IA)</span>
          </button>

          <button
            onClick={() => setActiveModal('news')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-800 text-slate-300 transition"
          >
            <Newspaper className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Blue News</span>
          </button>

          <button
            onClick={() => setActiveModal('npcs')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-800 text-slate-300 transition"
          >
            <Users className="w-3.5 h-3.5 text-amber-400" />
            <span>Blue NPCs</span>
          </button>

          <button
            onClick={() => setActiveModal('politics')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-800 text-slate-300 transition"
          >
            <Vote className="w-3.5 h-3.5 text-purple-400" />
            <span>Governo</span>
          </button>

          <button
            onClick={() => setActiveModal('trade')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-800 text-slate-300 transition"
          >
            <Truck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Rotas</span>
          </button>

          <button
            onClick={() => setActiveModal('profile')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <User className="w-3.5 h-3.5 text-cyan-300" />
            <span>Blue ID</span>
          </button>
        </div>
      </div>
    </header>
  );
};
