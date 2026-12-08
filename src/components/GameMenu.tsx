/**
 * GameMenu — botão ☰ fixo no topo-direito, sempre visível em todas as salas.
 * Permite trocar de sala (Jogo 3D, Mapa, Cidade, Edifício, Interior) e
 * acessar controles de jogo/clima sem poluir a tela do jogador.
 */
import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { music } from '../utils/music';
import {
  loadQuality,
  saveQuality,
  QUALITY_PRESETS,
  type QualityLevel,
} from '../game3d/graphicsQuality';
import { useDeviceProfile } from '../game3d/deviceProfile';
import { InstallOverlay } from './InstallOverlay';
import { AdBanner } from './AdBanner';

type CameraLevel = 'GAME_3D' | 'WORLD' | 'CITY' | 'BUILDING' | 'INTERIOR';

const ROOMS: { id: CameraLevel; label: string; desc: string; accent: string }[] = [
  { id: 'GAME_3D', label: '🎮 Jogo 3D', desc: 'Sala principal — mundo animado', accent: 'cyan' },
  { id: 'WORLD', label: '🗺️ Mapa do Mundo', desc: 'Viajar entre cidades', accent: 'blue' },
  { id: 'CITY', label: '🏙️ Cidade Isométrica', desc: 'Vista estratégica da cidade', accent: 'sky' },
  { id: 'BUILDING', label: '🏢 Meu Edifício', desc: 'Detalhes do lote selecionado', accent: 'indigo' },
  { id: 'INTERIOR', label: '🚪 Interior', desc: 'Dentro da sua empresa', accent: 'emerald' },
];

const ACCENTS: Record<string, string> = {
  cyan: 'border-cyan-500/60 bg-cyan-950/40 text-cyan-200',
  blue: 'border-blue-500/60 bg-blue-950/40 text-blue-200',
  sky: 'border-sky-500/60 bg-sky-950/40 text-sky-200',
  indigo: 'border-indigo-500/60 bg-indigo-950/40 text-indigo-200',
  emerald: 'border-emerald-500/60 bg-emerald-950/40 text-emerald-200',
};

export const GameMenu: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  const [quality, setQuality] = useState<QualityLevel>(() => loadQuality());
  const [showInstall, setShowInstall] = useState(false);
  const device = useDeviceProfile();

  useEffect(() => {
    const onQuality = (e: Event) => setQuality((e as CustomEvent<QualityLevel>).detail);
    window.addEventListener('bw:graphics-quality', onQuality);
    return () => window.removeEventListener('bw:graphics-quality', onQuality);
  }, []);
  const {
    cameraLevel,
    setCameraLevel,
    isAdminFounder,
    grantFounderTreasury,
    unlockAllPlotsForBluewhite,
    setSimulationHour,
    triggerPositionReset,
    toggleSound,
    authUser,
    signOutGoogle,
    setActiveModal,
  } = useGame();

  return (
    <div className="fixed top-4 right-4 z-[70] pointer-events-auto flex flex-col items-end gap-2">
      {open && (
        <div className="w-72 max-h-[80vh] overflow-y-auto bg-slate-950/95 backdrop-blur-md rounded-2xl border border-cyan-500/40 shadow-2xl p-3 text-xs select-none">
          <div className="flex items-center justify-between mb-2">
            <span className="font-black text-cyan-300 uppercase tracking-wider">Menu do Mundo</span>
            <button
              onClick={() => setOpen(false)}
              className="text-slate-500 hover:text-slate-200 transition"
            >
              ✕
            </button>
          </div>

          {/* Conta Blue World */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">Conta</div>
          {authUser ? (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-2">
              <button
                onClick={() => {
                  setActiveModal('auth');
                  setOpen(false);
                }}
                className="flex items-center gap-2 w-full text-left"
              >
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-white text-xs overflow-hidden shrink-0">
                  {authUser.photoURL ? (
                    <img src={authUser.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    authUser.name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold text-emerald-200 truncate">
                    {authUser.name}
                  </span>
                  <span className="block text-[9px] text-emerald-400/70 font-mono truncate">
                    {authUser.citizenId} • {authUser.provider === 'google' ? 'Google' : 'Email'}
                  </span>
                </span>
                <span className="text-[9px] text-emerald-300 font-bold">Conta →</span>
              </button>
              <button
                onClick={() => {
                  signOutGoogle();
                  setOpen(false);
                }}
                className="mt-2 w-full py-1.5 rounded-lg bg-rose-950/60 border border-rose-500/30 text-rose-300 text-[10px] font-bold hover:bg-rose-900/60 transition"
              >
                Terminar sessão
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setActiveModal('auth');
                setOpen(false);
              }}
              className="flex items-center gap-2 w-full px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 font-bold transition active:scale-[0.98] mb-3"
            >
              <span className="text-base">👤</span>
              <span className="flex flex-col leading-tight text-left">
                <span>Entrar / Criar conta</span>
                <span className="text-[9px] text-emerald-400/70 font-medium">
                  Email ou Google — guarda o teu progresso
                </span>
              </span>
            </button>
          )}

          {/* Salas / Modos de visão */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">Outras Salas</div>
          <div className="flex flex-col gap-1.5 mb-3">
            {ROOMS.map((room) => {
              const active = cameraLevel === room.id;
              return (
                <button
                  key={room.id}
                  onClick={() => {
                    setCameraLevel(room.id);
                    setOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left font-bold transition active:scale-[0.98] ${
                    active
                      ? ACCENTS[room.accent]
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="text-base">{room.label.split(' ')[0]}</span>
                  <span className="flex flex-col leading-tight">
                    <span>{room.label.slice(room.label.indexOf(' ') + 1)}</span>
                    <span className="text-[9px] text-slate-500 font-medium">{room.desc}</span>
                  </span>
                  {active && (
                    <span className="ml-auto w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instalar */}
          <button
            onClick={() => {
              setShowInstall(true);
              setOpen(false);
            }}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-950/30 text-amber-200 font-bold transition active:scale-[0.98] mb-3"
          >
            <span className="text-base">📲</span>
            <span className="flex flex-col leading-tight text-left">
              <span>Instalar o jogo</span>
              <span className="text-[9px] text-amber-400/70 font-medium">Telemóvel (PWA/APK) e PC</span>
            </span>
          </button>

          {/* Economia */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">Economia</div>
          <button
            onClick={() => {
              window.dispatchEvent(new Event('bw:open-economy'));
              setOpen(false);
            }}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 font-bold transition active:scale-[0.98] mb-3"
          >
            <span className="text-base">📊</span>
            <span className="flex flex-col leading-tight text-left">
              <span>Observatório económico</span>
              <span className="text-[9px] text-emerald-400/70 font-medium">Blue Coin, PIB, Gini e receita de anúncios</span>
            </span>
          </button>

          {/* Tutorial & newcomers */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">
            Ajuda
          </div>
          <button
            onClick={() => {
              window.dispatchEvent(new Event('bw:open-tutorial'));
              setOpen(false);
            }}
            className="flex items-center gap-2 w-full px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-950/40 text-cyan-200 font-bold transition active:scale-[0.98] mb-3"
          >
            <span className="text-base">🎓</span>
            <span className="flex flex-col leading-tight text-left">
              <span>Rever Tutorial</span>
              <span className="text-[9px] text-cyan-400/70 font-medium">Como jogar em 7 passos</span>
            </span>
          </button>

          {/* Som & Música */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">
            Som &amp; Música
          </div>
          <div className="flex gap-1.5 mb-3">
            <button
              onClick={() => {
                toggleSound();
                setSfxOn((v) => !v);
              }}
              className={`flex-1 px-2 py-1.5 rounded-lg border text-[10px] font-bold transition ${
                sfxOn ? 'border-cyan-500/50 bg-cyan-950/60 text-cyan-300' : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              {sfxOn ? '🔊 Efeitos' : '🔇 Efeitos'}
            </button>
            <button
              onClick={() => {
                setMusicOn((v) => {
                  music.setEnabled(!v);
                  return !v;
                });
              }}
              className={`flex-1 px-2 py-1.5 rounded-lg border text-[10px] font-bold transition ${
                musicOn ? 'border-violet-500/50 bg-violet-950/60 text-violet-300' : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              {musicOn ? '🎵 Música' : '🎼 Música'}
            </button>
          </div>

          {/* Gráficos */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">
            Gráficos (qualidade)
          </div>
          <div className="grid grid-cols-4 gap-1 mb-1">
            {(Object.keys(QUALITY_PRESETS) as QualityLevel[]).map((q) => (
              <button
                key={q}
                onClick={() => {
                  saveQuality(q);
                  setQuality(q);
                }}
                className={`py-1.5 rounded-lg border text-[9px] font-bold transition ${
                  quality === q
                    ? 'border-violet-400/70 bg-violet-950/70 text-violet-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600'
                }`}
              >
                {QUALITY_PRESETS[q].label}
              </button>
            ))}
          </div>
          <div className="text-[8px] text-slate-500 mb-3 leading-snug">
            {QUALITY_PRESETS[quality].description} · Oclusão ambiente, raios solares, bloom e sombras
          </div>

          {/* Clima & jogo */}
          <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">Clima & jogo</div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            <button
              onClick={() => {
                window.dispatchEvent(new Event('bw:orientation-gate'));
              }}
              title="Deteção automática de ecrã — telemóvel em retrato"
              className="px-2 py-1 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 font-medium"
            >
              📱 Orientação / Ecrã
            </button>
            <button
              onClick={() => setSimulationHour(6)}
              className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-300 font-medium"
            >
              🌅 06h
            </button>
            <button
              onClick={() => setSimulationHour(12)}
              className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-amber-400 font-medium"
            >
              ☀️ 12h
            </button>
            <button
              onClick={() => setSimulationHour(21)}
              className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-cyan-300 font-medium"
            >
              🌃 21h
            </button>
            <button
              onClick={triggerPositionReset}
              title="Destravar posição do avatar no centro"
              className="px-2 py-1 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-500/40 text-red-300 font-mono"
            >
              ⚡ Centro
            </button>
          </div>

          {/* Publicidade externa / house ads */}
          <div className="mt-3">
            <AdBanner placement="menu-banner" variant="card" />
          </div>

          {/* Controles de Fundador */}
          {isAdminFounder && (
            <>
              <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">
                Fundador 👑
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={grantFounderTreasury}
                  title="Injetar +1,000,000 Blue Coins no Tesouro"
                  className="px-2 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 font-bold"
                >
                  💰 +1M BC
                </button>
                <button
                  onClick={unlockAllPlotsForBluewhite}
                  title="Conquistar todos os lotes para a Bluewhite Corp"
                  className="px-2 py-1 rounded-lg bg-blue-950/80 hover:bg-blue-900 border border-blue-500/40 text-blue-300 font-bold"
                >
                  🏢 Lotes
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Botão principal ☰ */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Menu — ver outras salas"
        className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-black text-sm shadow-2xl backdrop-blur-md border transition active:scale-95 ${
          open
            ? 'bg-cyan-500 text-slate-950 border-cyan-300'
            : 'bg-slate-950/90 text-cyan-300 border-cyan-500/40 hover:border-cyan-400 hover:text-white'
        }`}
      >
        <span className="text-lg leading-none">{open ? '✕' : '☰'}</span>
        <span>Menu</span>
      </button>
      {showInstall && <InstallOverlay onClose={() => setShowInstall(false)} />}
    </div>
  );
};
