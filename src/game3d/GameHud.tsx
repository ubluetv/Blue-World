/**
 * GameHud — HUD novo do motor R3F.
 * D-pad na tela (usa inputState compartilhado), atalhos, chat e contador online.
 */
import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { setKey, resetInputState, type InputKey } from './inputState';
import { sendChat } from '../net/initMultiplayer';
import { worldBus } from './worldBus';
import { sound } from '../utils/audio';
import { music, moodFor } from '../utils/music';
import { EconomyBalancerPlugin } from './pluginsIntelligent';
import { ExchangeModal } from '../components/ExchangeModal';
import { DepositModal } from '../components/DepositModal';
import { Minimap } from './Minimap';
import { MissionTracker } from '../components/MissionTracker';
import { NpcTalkPanel } from '../components/NpcTalkPanel';
import { ProfessionPanel } from '../components/ProfessionPanel';
import { MarketplaceModal } from '../components/MarketplaceModal';
import { LandMarketModal } from '../components/LandMarketModal';
import { UserProfileModal } from '../components/UserProfileModal';
import { EconomyDashboard } from '../components/EconomyDashboard';
import { rankFor } from '../config/economy';
import { useSocial, unreadCount } from '../net/socialStore';
import { apiUrl } from '../config/server';
import { currentDimension, type WorldDimension } from './dimensions';
import { useDeviceProfile } from './deviceProfile';
import { TouchJoystick } from './TouchJoystick';
import { VoicePtt } from './VoicePtt';

const DPAD_BTN: Record<InputKey, { label: string; cls: string }> = {
  forward: { label: '▲', cls: 'col-start-2 row-start-1' },
  left: { label: '◀', cls: 'col-start-1 row-start-2' },
  backward: { label: '▼', cls: 'col-start-2 row-start-3' },
  right: { label: '▶', cls: 'col-start-3 row-start-2' },
  sprint: { label: '⚡', cls: '' },
  jump: { label: '⤒', cls: '' },
  interact: { label: 'E', cls: '' },
};

export function GameHud() {
  const { player, selectedCityId, cities, citizenId, virtualProducts, currentMission, currentObjective, inGameHour, authUser, setActiveModal, openPhone }: any = useGame();
  const device = useDeviceProfile();
  const city = cities.find((c: any) => c.id === selectedCityId) || cities[0];
  const social = useSocial();
  const phoneUnread = unreadCount(social);
  const isPhone = device.kind === 'phone';
  const isPhonePortrait = isPhone && device.orientation === 'portrait';
  const isPhoneLandscape = isPhone && device.orientation === 'landscape';
  const [showModals, setShowModals] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);
  const [chatMsg, setChatMsg] = useState('');
  const [fps, setFps] = useState(0);
  const [remoteCount, setRemoteCount] = useState(1);
  const [advice, setAdvice] = useState<{ message: string; type: 'info' | 'alert' | 'vip' } | null>(null);
  const [dimension, setDimension] = useState<WorldDimension>(() => currentDimension());
  // Rank do cidadão (património = BC em caixa)
  const rank = rankFor(player.blueCoins);

  // 🤖 Plugin inteligente: EconomyBalancer analisa economia a cada mudança
  const balancerRef = useRef(new EconomyBalancerPlugin());
  useEffect(() => {
    const avgPrice = virtualProducts?.length ? virtualProducts.reduce((a: number, p: any) => a + p.priceBC, 0) / virtualProducts.length : 0;
    setAdvice(balancerRef.current.onTick({ products: virtualProducts?.length || 0, avgPrice, balance: player.blueCoins }));
    const t = setInterval(() => {
      setAdvice(balancerRef.current.onTick({ products: virtualProducts?.length || 0, avgPrice, balance: player.blueCoins }));
    }, 15000);
    return () => clearInterval(t);
  }, [virtualProducts, player.blueCoins]);

  // Dimensão ativa (mundo, interior, voo) — derivada do worldBus.
  useEffect(() => {
    const timer = setInterval(() => setDimension(currentDimension()), 400);
    return () => clearInterval(timer);
  }, []);

  // Atalhos externos (menu, anúncios, notificações) para os modais do HUD.
  useEffect(() => {
    const openEconomy = () => setShowModals('economy');
    const openMarketplace = () => setShowModals('marketplace');
    window.addEventListener('bw:open-economy', openEconomy);
    window.addEventListener('bw:open-marketplace', openMarketplace);
    return () => {
      window.removeEventListener('bw:open-economy', openEconomy);
      window.removeEventListener('bw:open-marketplace', openMarketplace);
    };
  }, []);

  // FPS ao vivo (conta frames por 1s)
  useEffect(() => {
    let frames = 0, acc = 0, last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames++;
      acc = now - last;
      if (acc >= 1000) {
        setFps(Math.round((frames * 1000) / acc));
        frames = 0; last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ——— MÚSICA ADAPTATIVA: o humor muda conforme a zona ———
  useEffect(() => {
    const t = setInterval(() => {
      const z = worldBus.playerZ;
      const inside = worldBus.interior.inside;
      const flying = worldBus.flight.active;
      const nearClub = Math.hypot(worldBus.playerX - (-34), worldBus.playerZ - 40) < 30;
      music.setMood(moodFor(z, inside, flying, inGameHour, nearClub));
    }, 1500);
    return () => clearInterval(t);
  }, [inGameHour]);

  // ——— SOM DO JOGO: ambiência que muda conforme a zona ———
  useEffect(() => {
    // arranque no primeiro gesto do utilizador (política de autoplay)
    const start = () => {
      sound.startAmbient('cidade');
      music.start();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      const z = worldBus.playerZ;
      const inside = worldBus.interior.inside;
      if (inside) sound.setAmbient('interior');
      else if (z > 190) sound.setAmbient('mato');
      else sound.setAmbient('cidade');
    }, 1500);
    return () => clearInterval(t);
  }, []);

  // Contador online do servidor
  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const r = await fetch(apiUrl('/api/health'));
        const d = await r.json();
        setRemoteCount(d.players || 1);
      } catch {}
    };
    fetchHealth();
    const timer = setInterval(fetchHealth, 10000);
    return () => clearInterval(timer);
  }, []);

  // A receção de interiores pode abrir os modais de economia do HUD.
  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (['exchange', 'deposit', 'marketplace', 'land', 'profile'].includes(detail)) {
        setShowModals(detail);
      }
    };
    window.addEventListener('bw-open-hud-modal', onOpen);
    return () => window.removeEventListener('bw-open-hud-modal', onOpen);
  }, []);

  const hold = (key: InputKey) => ({
    onPointerDown: () => setKey(key, true),
    onPointerUp: () => setKey(key, false),
    onPointerLeave: () => setKey(key, false),
    onPointerCancel: () => setKey(key, false),
  });

  return (
    <>
      {/* TOP LEFT: chip de status minimalista */}
      <div className="absolute top-4 left-4 z-20 flex flex-col items-start gap-2 pointer-events-auto">
        <div className="flex items-center gap-2 max-w-[calc(100vw-2rem)] bg-slate-950/90 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-cyan-500/40 text-[11px] shadow-xl">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-black text-cyan-300 uppercase tracking-wider">{city.name}</span>
          <span className="hidden sm:inline w-[1px] h-3.5 bg-slate-700" />
          <span className="hidden sm:inline font-mono text-cyan-400/80">{fps} FPS</span>
          <span className="hidden md:inline w-[1px] h-3.5 bg-slate-700" />
          <span className="hidden md:inline font-mono text-emerald-400">{remoteCount} online</span>
          <span className="w-[1px] h-3.5 bg-slate-700" />
          <span
            className="hidden lg:inline font-mono text-[10px] font-bold"
            style={{ color: dimension.color }}
            title={`${dimension.name} — ${dimension.description} (${dimension.shard})`}
          >
            {dimension.icon} {dimension.short}
          </span>
          <span className="w-[1px] h-3.5 bg-slate-700" />
          <span className="font-mono text-cyan-300">{player.blueCoins.toLocaleString(undefined, { maximumFractionDigits: 0 })} BC</span>
          {!authUser && (
            <button
              onClick={() => setActiveModal('auth')}
              className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black transition"
              title="Entrar ou criar conta"
            >
              Entrar
            </button>
          )}
          {/* Rank do cidadão — tudo dentro do Blue World vale BC */}
          <span className="hidden sm:inline text-[10px] font-bold text-violet-300/90 bg-violet-950/50 border border-violet-500/30 px-1.5 py-0.5 rounded-md">
            {rank.icon} {rank.rank}
          </span>
        </div>

        {/* 🤖 Conselho do plugin inteligente */}
        {advice && (
          <div
            className={`text-[10px] font-mono px-2.5 py-1 rounded-lg border backdrop-blur-md max-w-[300px] truncate ${
              advice.type === 'alert'
                ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
                : advice.type === 'vip'
                ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-950/80 border-slate-600/50 text-slate-300'
            }`}
            title={advice.message}
          >
            {advice.message}
          </div>
        )}

        {/* Atalhos — economia */}
        <div className="flex items-center gap-1.5">
          {[
            { emoji: '📱', act: () => openPhone('messages'), tip: phoneUnread ? `Telemóvel — ${phoneUnread} mensagem(ns)` : 'Telemóvel Blue World', badge: phoneUnread },
            { emoji: '📊', act: () => setShowModals('economy'), tip: 'Economia — gráficos e Blue Coin' },
            { emoji: '💱', act: () => setShowModals('exchange'), tip: 'Câmbio' },
            { emoji: '💰', act: () => setShowModals('deposit'), tip: 'Depositar dinheiro real' },
            { emoji: '🛒', act: () => setShowModals('marketplace'), tip: 'Marketplace' },
            { emoji: '🏘️', act: () => setShowModals('land'), tip: 'Terrenos' },
            { emoji: authUser ? '✅' : '📝', act: () => setActiveModal('auth'), tip: authUser ? 'Conta' : 'Entrar / Criar conta' },
            { emoji: '👤', act: () => setShowModals('profile'), tip: 'Perfil' },
            { emoji: '💬', act: () => setShowChat((v) => !v), tip: 'Chat' },
          ].map((b) => (
            <button key={b.tip} onClick={b.act} title={b.tip}
              className="relative w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-cyan-500/60 text-sm flex items-center justify-center transition">
              {b.emoji}
              {!!(b as any).badge && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border border-slate-950">
                  {(b as any).badge > 9 ? '9+' : (b as any).badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Minimapa (topo-direita, abaixo do Menu) */}
      <div className={`absolute z-20 pointer-events-none ${isPhonePortrait ? 'top-[7rem] right-2' : 'top-[4.2rem] right-2 md:right-4'}`}>
        <Minimap
          targetLocationId={currentObjective?.targetLocationId || null}
          missionLabel={currentObjective?.label}
          className={
            isPhonePortrait
              ? 'w-[92px] h-[92px] md:w-[164px] md:h-[164px]'
              : isPhoneLandscape
                ? 'w-[108px] h-[108px] md:w-[164px] md:h-[164px]'
                : 'w-[132px] h-[132px] md:w-[164px] md:h-[164px]'
          }
        />
      </div>

      {/* Tracker de missão (topo-esquerda, abaixo do HUD e dos atalhos) */}
      <div className={`absolute z-20 pointer-events-none ${isPhonePortrait ? 'top-[12.5rem] left-2' : 'top-[9.4rem] left-2 md:left-4'}`}>
        <div className={isPhonePortrait ? 'w-[min(280px,calc(100vw-10.5rem))]' : undefined}>
          <MissionTracker />
        </div>
      </div>

      {/* Painel de conversa com NPC (pode conversar a caminho) */}
      <NpcTalkPanel />

      {/* Profissão ativa */}
      <div className="absolute bottom-24 right-2 md:right-4 z-20 pointer-events-none hidden md:block">
        <ProfessionPanel />
      </div>
      <div className={`absolute z-20 pointer-events-none w-[calc(100vw-1rem)] max-w-[300px] ${isPhonePortrait ? 'bottom-44 left-1/2 -translate-x-1/2 md:hidden' : 'bottom-24 right-2 md:hidden'}`}>
        <ProfessionPanel />
      </div>

      {/* D-pad em tela (computador) */}
      {!device.touch && (
        <div className="absolute bottom-3 left-3 md:bottom-6 md:left-6 z-20 pointer-events-auto select-none" data-bw-dpad="true">
          <div className="grid grid-cols-3 grid-rows-3 gap-1.5 bg-slate-950/85 backdrop-blur-md p-2 md:p-2.5 rounded-2xl border border-cyan-500/40 shadow-2xl">
            {(['forward', 'left', 'backward', 'right'] as InputKey[]).map((k) => (
              <button key={k} {...hold(k)}
                className={`${DPAD_BTN[k].cls} w-10 h-10 md:w-12 md:h-12 rounded-xl bg-slate-900 border-2 border-cyan-500/40 text-cyan-300 font-black text-lg flex items-center justify-center active:bg-cyan-400 active:text-slate-950 active:scale-95 transition touch-none`}>
                {DPAD_BTN[k].label}
              </button>
            ))}
            <button {...hold('jump')}
              className="col-start-3 row-start-3 w-10 h-10 md:w-12 md:h-12 rounded-xl bg-blue-900 border-2 border-blue-500/50 text-blue-200 font-black text-sm flex items-center justify-center active:bg-blue-500 active:text-white active:scale-95 transition touch-none">
              {DPAD_BTN.jump.label}
            </button>
            <button {...hold('sprint')}
              className="col-start-3 row-start-1 w-10 h-10 md:w-12 md:h-12 rounded-xl bg-amber-900 border-2 border-amber-500/50 text-amber-200 font-black text-base flex items-center justify-center active:bg-amber-500 active:text-white active:scale-95 transition touch-none">
              {DPAD_BTN.sprint.label}
            </button>
          </div>
          <div className="mt-1 hidden md:block text-[9px] text-cyan-400/70 font-mono text-center">W/S andar • A/D virar • ⚡ correr • ⤒ pular • V falar</div>
        </div>
      )}

      {/* Joystick analógico redondo (telemóvel/tablet) */}
      {device.touch && (
        <div className="absolute bottom-3 left-3 md:bottom-5 md:left-5 z-20 pointer-events-auto">
          <TouchJoystick />
        </div>
      )}

      {/* Voz de proximidade — botão no telemóvel, tecla V no computador */}
      <VoicePtt touch={device.touch} />

      {/* Chat */}
      {showChat && (
        <div className={`absolute left-3 right-3 z-20 pointer-events-auto w-auto md:w-72 bg-slate-950/95 backdrop-blur-md rounded-2xl border border-cyan-500/40 shadow-2xl overflow-hidden ${device.touch ? 'bottom-[9.6rem] md:bottom-6 md:left-44 md:right-auto' : 'bottom-3 md:bottom-6 md:left-44 md:right-auto'}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatMsg.trim()) return;
              sendChat(chatMsg.trim(), citizenId || 'anon', player.name || 'Cidadão', selectedCityId);
              setChatMsg('');
            }}
            className="flex gap-1.5 p-2"
          >
            <input
              value={chatMsg}
              onChange={(ev) => setChatMsg(ev.target.value)}
              placeholder="Mensagem global..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            <button type="submit" className="px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition">➤</button>
          </form>
        </div>
      )}

      {/* Modais */}
      {showModals === 'exchange' && <ExchangeModal onClose={() => setShowModals(null)} />}
      {showModals === 'deposit' && <DepositModal onClose={() => setShowModals(null)} />}
      {showModals === 'marketplace' && <MarketplaceModal onClose={() => setShowModals(null)} />}
      {showModals === 'land' && <LandMarketModal onClose={() => setShowModals(null)} />}
      {showModals === 'profile' && <UserProfileModal onClose={() => setShowModals(null)} />}
      {showModals === 'economy' && <EconomyDashboard onClose={() => setShowModals(null)} />}
    </>
  );
}
