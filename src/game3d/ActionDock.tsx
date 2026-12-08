/**
 * ActionDock — botões de AÇÃO do lado direito da tela.
 *   🚪 Entrar / Sair — casa (interior) ou carro (dirigir)
 *   💰 Comprar / Vender — terreno, loja, produtos (abre o mercado certo)
 *   💬 Conversar — chat ao vivo + SMS (caixa de mensagens offline)
 *   🏗️ Construir — casas prontas colocadas nos seus terrenos
 *   👥 Amigos/Família — social, famílias, empregos
 * Os botões acendem quando o mundo detecta proximidade (worldBus).
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus, requestTeleport, setDriving, enterInterior, exitInterior, startFlight, endFlight, stealCar } from './worldBus';
import { BuildModal } from './BuildModal';
import { TaxiModal } from './TaxiModal';
import { JobsModal } from './JobsModal';
import { LandMarketModal } from '../components/LandMarketModal';
import { MarketplaceModal } from '../components/MarketplaceModal';
import { CarShopModal } from './CarShopModal';
import { PresidentModal } from './PresidentModal';
import { BlueVaultModal } from './BlueVaultModal';
import { BlueMindChatModal } from '../components/BlueMindChatModal';
import { EventsModal } from '../components/EventsModal';
import { AdSlotsModal } from '../components/AdSlotsModal';
import { CharacterShopModal } from '../components/CharacterShopModal';
import { AIRPORT_POS } from './AirportLayer';
import { useSocial, unreadCount } from '../net/socialStore';
import { useDeviceProfile } from './deviceProfile';
import { setKey } from './inputState';

const BTN =
  'pointer-events-auto flex items-center justify-center md:justify-start gap-2 px-2 md:px-3 py-2 rounded-2xl border backdrop-blur-md shadow-xl select-none transition active:scale-95 shrink-0';

export function ActionDock() {
  const { player, spawnFloatingCash, sound, spendBC, openPhone }: any = useGame();
  const device = useDeviceProfile();
  const [tick, setTick] = useState(0); // força leitura do worldBus a cada frame leve
  const [modal, setModal] = useState<null | 'build' | 'taxi' | 'jobs' | 'market' | 'marketLand' | 'marketShop' | 'cars' | 'president' | 'vault' | 'blueMind' | 'events' | 'ads' | 'character'>(null);
  const [sheet, setSheet] = useState(false);
  const [actionWheel, setActionWheel] = useState(false);
  const [flash, setFlash] = useState('');
  const social = useSocial();
  const smsCount = unreadCount(social);

  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 250);
    return () => clearInterval(t);
  }, []);

  // A receção de interiores pode abrir os mesmos modais da dock.
  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === 'string') setModal(detail as any);
    };
    window.addEventListener('bw-open-action', onOpen);
    return () => window.removeEventListener('bw-open-action', onOpen);
  }, []);

  // Carregar carro comprado + ligar multas ao saldo
  useEffect(() => {
    try {
      const id = localStorage.getItem('bw-owned-car');
      if (id) {
        const colors: Record<string, string> = {
          'car-hatch': '#38bdf8', 'car-sedan': '#e2e8f0', 'car-suv': '#22c55e',
          'car-sport': '#ef4444', 'car-van': '#f59e0b', 'car-taxi': '#facc15',
        };
        worldBus.ownedCar = { id, name: id, color: colors[id] || '#38bdf8', kind: id };
        worldBus.carColor = colors[id] || '#38bdf8';
      }
    } catch {}
    worldBus.onFine = (amount, reason) => {
      spendBC?.(amount, `🚨 Multa — ${reason}`);
      setFlash(`🚨 Multa de ${amount} BC — ${reason}`);
      setTimeout(() => setFlash(''), 2600);
    };
    return () => { worldBus.onFine = undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inside = worldBus.interior.inside;
  const nearBuilding =
    !inside && worldBus.nearestBuilding && worldBus.nearestBuilding.dist < 9
      ? worldBus.nearestBuilding
      : null;
  // Aeroporto da Blue City — permite apanhar voo
  const inFlight = worldBus.flight.active;
  const distAirport = Math.hypot(worldBus.playerX - AIRPORT_POS.x, worldBus.playerZ - AIRPORT_POS.z);
  const nearAirport = !inside && !inFlight && distAirport < 45;
  const nearCar = !inside && worldBus.nearestCar && !worldBus.driving
    ? Math.hypot(worldBus.nearestCar.x - worldBus.playerX, worldBus.nearestCar.z - worldBus.playerZ) < 7
      ? worldBus.nearestCar
      : null
    : null;
  const nearExit = inside && worldBus.nearExit;
  const nearSeat = inside ? worldBus.nearSeat : null;
  const seated = worldBus.seated;
  const nearCarIndex = nearCar ? worldBus.cars.findIndex((c) => c.id === nearCar.id) : -1;
  const canSteal = !inside && !worldBus.driving && !!nearCar?.parked && !nearCar.stolen;

  const steal = useCallback(() => {
    if (nearCarIndex < 0) return;
    if (stealCar(nearCarIndex)) {
      sound?.playChime?.();
      setFlash('🚨 Carro roubado! A polícia está a caminho — foge!');
      setTimeout(() => setFlash(''), 3200);
    }
  }, [nearCarIndex, sound]);

  const toggleSeat = useCallback(() => {
    if (worldBus.seated) {
      worldBus.seated = false;
      worldBus.seatId = null;
      sound?.playClick?.();
      setFlash('🧍 Levantaste-te');
    } else if (worldBus.nearSeat) {
      worldBus.seated = true;
      worldBus.seatId = worldBus.nearSeat.id;
      sound?.playChime?.();
      setFlash(`🪑 Sentaste-te — ${worldBus.nearSeat.label}`);
    } else {
      return;
    }
    setTimeout(() => setFlash(''), 1800);
  }, [sound]);

  const enter = useCallback(() => {
    // 🚪 Prioridade: sair do carro > sair do interior (perto da porta) > entrar na casa > subir no carro
    if (worldBus.driving) {
      setDriving(false);
      setFlash('🚪 Saiu do carro');
      sound?.playClick?.();
      setTimeout(() => setFlash(''), 1800);
      return;
    }
    if (worldBus.interior.inside) {
      if (worldBus.nearExit) {
        exitInterior();
        sound?.playDoor?.();
        sound?.playChime?.();
        setFlash('👋 Saíste para a rua');
      } else {
        setFlash('🚶 Anda até à porta (marcada a verde) para sair');
      }
      setTimeout(() => setFlash(''), 2000);
      return;
    }
    if (nearBuilding) {
      enterInterior(nearBuilding.name, nearBuilding);
      sound?.playDoor?.();
      sound?.playChime?.();
      setFlash('🏠 Entraste em ' + nearBuilding.name + ' — atendimento à entrada!');
      setTimeout(() => setFlash(''), 2400);
      return;
    }
    if (nearCar) {
      if (!worldBus.ownedCar) {
        setFlash('🔑 Precisas de comprar um carro no Stand 🚗');
        setModal('cars');
        setTimeout(() => setFlash(''), 2600);
        return;
      }
      setDriving(true, worldBus.ownedCar.color || nearCar.color);
      sound?.playChime?.();
      setFlash('🚗 A conduzir! W/S acelera/trava, A/D vira, E ou 🚪 para sair');
      setTimeout(() => setFlash(''), 2500);
    }
  }, [nearBuilding, nearCar, nearExit, sound]);

  // tecla E = entrar/sair (mesma ação do botão); F = sentar/levantar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyE') enter();
      if (e.code === 'KeyF') toggleSeat();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enter, toggleSeat]);

  const disabledEnter = !worldBus.driving && !nearBuilding && !nearCar && !(inside && nearExit);

  // Telemóvel/tablet: uma alavanca à esquerda e um botão redondo de ações à direita.
  // No computador mantém-se a dock lateral completa.
  const touchUI = device.touch;

  return (
    <>
      {/* FLASH de feedback */}
      {flash && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[65] px-4 py-2 rounded-2xl bg-slate-950/90 border border-cyan-500/50 text-cyan-200 text-xs font-bold shadow-2xl pointer-events-none">
          {flash}
        </div>
      )}

      {/* DOCK DE AÇÕES — computador */}
      <div
        className={
          touchUI
            ? 'hidden'
            : 'absolute right-2 md:right-4 top-[13.5rem] md:top-[15.5rem] bottom-4 z-30 flex flex-col gap-1.5 pointer-events-none w-[46px] md:w-[190px] overflow-y-auto no-scrollbar'
        }
      >
        <div className="hidden md:block text-[9px] text-cyan-400/70 font-mono text-center uppercase tracking-widest mb-0.5">Ações</div>

        {/* 1. Entrar / Subir / Sair */}
        <button
          onClick={enter}
          disabled={disabledEnter}
          className={`${BTN} ${disabledEnter ? 'opacity-40 border-slate-700 bg-slate-950/60' : worldBus.driving ? 'border-amber-400/70 bg-amber-950/80' : inside ? 'border-cyan-400/70 bg-cyan-950/80' : 'border-emerald-400/70 bg-emerald-950/80 hover:bg-emerald-900/80'}`}
        >
          <span className="text-lg">{worldBus.driving ? '🚗' : inside ? (nearExit ? '🚪' : '🏠') : nearCar ? (worldBus.ownedCar ? '🔑' : '🛒') : '🚪'}</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">
            {worldBus.driving ? 'Sair do carro' : inside ? (nearExit ? 'Sair para a rua' : worldBus.interior.name || 'Interior') : nearCar ? (worldBus.ownedCar ? 'Subir no carro' : 'Comprar carro') : nearBuilding ? 'Entrar no edifício' : 'Entrar'}
          </span>
        </button>

        {/* 1b. Roubar carro estacionado */}
        {canSteal && (
          <button
            onClick={steal}
            className={`${BTN} border-rose-400/70 bg-rose-950/80 hover:bg-rose-900/80`}
          >
            <span className="text-lg">🚨</span>
            <span className="hidden md:block text-[11px] font-bold text-left leading-tight">
              Roubar carro
              <br /><span className="text-[9px] text-rose-300 font-normal">{nearCar?.locked ? 'alarme • procura 2' : 'sem alarme • procura 1'}</span>
            </span>
          </button>
        )}

        {/* 1c. Sentar / Levantar — cadeiras, sofás e sala de espera */}
        <button
          onClick={toggleSeat}
          disabled={!seated && !nearSeat}
          className={`${BTN} ${!seated && !nearSeat ? 'opacity-40 border-slate-700 bg-slate-950/60' : seated ? 'border-rose-400/70 bg-rose-950/80' : 'border-amber-400/70 bg-amber-950/80 hover:bg-amber-900/80'}`}
        >
          <span className="text-lg">{seated ? '🧍' : '🪑'}</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">
            {seated ? 'Levantar' : 'Sentar'}
            <br /><span className="text-[9px] text-amber-300 font-normal">{seated ? 'tecla F' : nearSeat ? nearSeat.label : 'aproxima-te de uma cadeira'}</span>
          </span>
        </button>

        {/* 2. Comprar / Vender */}
        <button
          onClick={() => setModal('market')}
          className={`${BTN} border-violet-400/70 bg-violet-950/80 hover:bg-violet-900/80`}
        >
          <span className="text-lg">💰</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Comprar / Vender<br /><span className="text-[9px] text-violet-300 font-normal">{player.blueCoins.toLocaleString('pt-PT')} BC</span></span>
        </button>

        {/* 3. Telemóvel — apps, navegador, mensagens e chamadas */}
        <button
          onClick={() => openPhone('home')}
          className={`${BTN} border-cyan-400/70 bg-cyan-950/80 hover:bg-cyan-900/80`}
        >
          <span className="text-lg">📱</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">
            Telemóvel
            {smsCount > 0 && <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white text-[8px]">{smsCount}</span>}
            <br /><span className="text-[9px] text-cyan-300 font-normal">apps • navegador • chamadas</span>
          </span>
        </button>

        {/* 4. Construir */}
        <button
          onClick={() => setModal('build')}
          className={`${BTN} border-orange-400/70 bg-orange-950/80 hover:bg-orange-900/80`}
        >
          <span className="text-lg">🏗️</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Construir<br /><span className="text-[9px] text-orange-300 font-normal">casas prontas</span></span>
        </button>

        {/* 5. Carros */}
        <button
          onClick={() => setModal('cars')}
          className={`${BTN} border-teal-400/70 bg-teal-950/80 hover:bg-teal-900/80`}
        >
          <span className="text-lg">🚗</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Stand de Carros<br /><span className="text-[9px] text-teal-300 font-normal">{worldBus.ownedCar ? 'comprado ✓' : 'compra p/ conduzir'}</span></span>
        </button>

        {/* 6. Amigos — lista de amizades do telemóvel */}
        <button
          onClick={() => openPhone('friends')}
          className={`${BTN} border-fuchsia-400/70 bg-fuchsia-950/80 hover:bg-fuchsia-900/80`}
        >
          <span className="text-lg">👥</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Amigos<br /><span className="text-[9px] text-fuchsia-300 font-normal">adicionar • chamar</span></span>
        </button>

        <button
          onClick={() => setModal('taxi')}
          className={`${BTN} border-yellow-400/70 bg-yellow-950/80 hover:bg-yellow-900/80`}
        >
          <span className="text-lg">🚕</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Chamar Táxi<br /><span className="text-[9px] text-yellow-300 font-normal">viajar por BC</span></span>
        </button>

        <button
          onClick={() => setModal('jobs')}
          className={`${BTN} border-sky-400/70 bg-sky-950/80 hover:bg-sky-900/80`}
        >
          <span className="text-lg">💼</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Empregos<br /><span className="text-[9px] text-sky-300 font-normal">garçom, vendedor, taxista</span></span>
        </button>

        <button
          onClick={() => setModal('president')}
          className={`${BTN} border-amber-400/70 bg-amber-950/80 hover:bg-amber-900/80`}
        >
          <span className="text-lg">🏛️</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Presidente<br /><span className="text-[9px] text-amber-300 font-normal">Boss da cidade</span></span>
        </button>

        <button
          onClick={() => setModal('vault')}
          className={`${BTN} border-cyan-400/70 bg-cyan-950/80 hover:bg-cyan-900/80`}
        >
          <span className="text-lg">🔐</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Cofre Blue<br /><span className="text-[9px] text-cyan-300 font-normal">BC • docs • API</span></span>
        </button>

        {/* Blue MIND IA */}
        <button
          onClick={() => setModal('blueMind')}
          className={`${BTN} border-violet-500/70 bg-violet-950/80 hover:bg-violet-900/80`}
        >
          <span className="text-lg">🧠</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Blue MIND IA<br /><span className="text-[9px] text-violet-300 font-normal">conversa • sabedoria</span></span>
        </button>

        {/* Eventos da cidade */}
        <button
          onClick={() => setModal('events')}
          className={`${BTN} border-amber-500/70 bg-amber-950/80 hover:bg-amber-900/80`}
        >
          <span className="text-lg">🎪</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Eventos<br /><span className="text-[9px] text-amber-300 font-normal">festas • concursos</span></span>
        </button>

        {/* Espaços de anúncio */}
        <button
          onClick={() => setModal('ads')}
          className={`${BTN} border-fuchsia-500/70 bg-fuchsia-950/80 hover:bg-fuchsia-900/80`}
        >
          <span className="text-lg">📢</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Anunciar<br /><span className="text-[9px] text-fuchsia-300 font-normal">espaços na cidade</span></span>
        </button>

        {/* ✈️ VOO — aparece junto ao Aeroporto da Blue City */}
        {inFlight ? (
          <button
            onClick={() => {
              endFlight();
              setFlash('🛬 Aterragem em curso…');
              setTimeout(() => setFlash(''), 2600);
            }}
            className={`${BTN} border-sky-400/70 bg-sky-950/80 hover:bg-sky-900/80`}
          >
            <span className="text-lg">🛬</span>
            <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Aterrar<br /><span className="text-[9px] text-sky-300 font-normal">alt {Math.round(worldBus.flight.altitude)} m</span></span>
          </button>
        ) : nearAirport ? (
          <button
            onClick={() => {
              startFlight(AIRPORT_POS.x - 260, AIRPORT_POS.z + 320, 320, 30);
              setFlash('✈️ Decolagem! W/S manche · A/D guinada · Espaço subir · Ctrl descer');
              sound?.playEngine?.();
              sound?.playHorn?.();
              setTimeout(() => setFlash(''), 4200);
            }}
            className={`${BTN} border-sky-400/70 bg-sky-950/80 hover:bg-sky-900/80`}
          >
            <span className="text-lg">✈️</span>
            <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Apanhar voo<br /><span className="text-[9px] text-sky-300 font-normal">Aeroporto Blue City</span></span>
          </button>
        ) : null}

        {/* Loja de personagem */}
        <button
          onClick={() => setModal('character')}
          className={`${BTN} border-pink-500/70 bg-pink-950/80 hover:bg-pink-900/80`}
        >
          <span className="text-lg">👕</span>
          <span className="hidden md:block text-[11px] font-bold text-left leading-tight">Personagem<br /><span className="text-[9px] text-pink-300 font-normal">roupa • óculos</span></span>
        </button>
      </div>

      {/* BOTÃO REDONDO DE AÇÃO — telemóvel/tablet */}
      {touchUI && (
        <>
          <button
            onClick={() => setActionWheel((v) => !v)}
            data-bw-action-orb="true"
            title="Modo de ação"
            aria-label="Modo de ação"
            className="fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 w-16 h-16 rounded-full border-2 border-cyan-300/70 bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-700 text-slate-950 shadow-[0_10px_35px_rgba(34,211,238,0.45)] flex flex-col items-center justify-center active:scale-95 transition select-none touch-none"
          >
            <span className="text-2xl leading-none">{actionWheel ? '✕' : '⚡'}</span>
            <span className="text-[8px] font-black tracking-wider mt-0.5">{actionWheel ? 'FECHAR' : 'AÇÕES'}</span>
            {!actionWheel && <span className="absolute inset-0 rounded-full border border-cyan-200/40 animate-ping opacity-20 pointer-events-none" />}
          </button>

          {actionWheel && (
            <div
              className="fixed inset-0 z-[82] flex items-center justify-center bg-slate-950/80 backdrop-blur-md pointer-events-auto"
              onClick={() => setActionWheel(false)}
            >
              <div
                className="relative w-[300px] h-[300px] max-w-[82vw] max-h-[82vw] rounded-full border border-cyan-400/25 bg-slate-950/70 shadow-[0_0_70px_rgba(34,211,238,0.18)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute inset-5 rounded-full border border-cyan-400/15" />
                <div className="absolute inset-12 rounded-full border border-dashed border-slate-600/50" />

                {[
                  { icon: worldBus.driving ? '🚗' : inside ? (nearExit ? '🚪' : '🏠') : nearCar ? (worldBus.ownedCar ? '🔑' : '🛒') : '🚪', label: 'Entrar', action: enter, disabled: disabledEnter },
                  { icon: '📱', label: 'Telemóvel', action: () => openPhone('home') },
                  { icon: '💰', label: 'Mercado', action: () => setModal('market') },
                  { icon: '🏗️', label: 'Construir', action: () => setModal('build') },
                  { icon: '⤒', label: 'Pular', action: () => { setKey('jump', true); setTimeout(() => setKey('jump', false), 140); } },
                  { icon: '⋯', label: 'Mais', action: () => { setSheet(true); } },
                ].map((a: any, i: number) => {
                  const angle = (-90 + i * 60) * (Math.PI / 180);
                  const x = Math.round(Math.cos(angle) * 112);
                  const y = Math.round(Math.sin(angle) * 112);
                  return (
                    <button
                      key={a.label}
                      disabled={a.disabled}
                      onClick={() => {
                        setActionWheel(false);
                        a.action();
                      }}
                      className={`absolute left-1/2 top-1/2 w-[62px] h-[62px] rounded-full border flex flex-col items-center justify-center gap-0.5 shadow-xl transition active:scale-95 ${
                        a.disabled
                          ? 'opacity-40 border-slate-700 bg-slate-900/90'
                          : 'border-cyan-400/50 bg-slate-900/95 text-cyan-100 hover:border-cyan-300 hover:bg-slate-800'
                      }`}
                      style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
                    >
                      <span className="text-xl leading-none">{a.icon}</span>
                      <span className="text-[8px] font-bold text-center leading-tight">{a.label}</span>
                    </button>
                  );
                })}

                <button
                  onClick={() => setActionWheel(false)}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-cyan-400/40 bg-slate-950 text-cyan-300 text-[9px] font-black uppercase tracking-wider flex flex-col items-center justify-center active:scale-95"
                  title="Fechar ações"
                >
                  <span className="text-lg">✕</span>
                  <span>Modo</span>
                  <span>ação</span>
                </button>
              </div>
              <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-mono text-cyan-200/70">
                escolhe uma ação • toca fora para fechar
              </div>
            </div>
          )}
        </>
      )}

      {/* SHEET de ações — telemóvel/tablet */}
      {touchUI && sheet && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center pointer-events-auto" onClick={() => setSheet(false)}>
          <div
            className="w-full bg-slate-950/97 backdrop-blur-md border-t border-cyan-500/40 rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black text-cyan-300 uppercase tracking-wider">Ações</span>
              <button onClick={() => setSheet(false)} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
            </div>
            <div className="grid grid-cols-3 gap-2 max-h-[60vh] overflow-y-auto no-scrollbar">
              {[
                { icon: worldBus.driving ? '🚗' : inside ? (nearExit ? '🚪' : '🏠') : nearCar ? (worldBus.ownedCar ? '🔑' : '🛒') : '🚪', label: worldBus.driving ? 'Sair do carro' : inside ? (nearExit ? 'Sair para a rua' : worldBus.interior.name || 'Interior') : nearCar ? (worldBus.ownedCar ? 'Subir no carro' : 'Comprar carro') : nearBuilding ? 'Entrar no edifício' : 'Entrar', action: enter, disabled: disabledEnter },
                { icon: '📱', label: 'Telemóvel', action: () => openPhone('home') },
                { icon: '💰', label: 'Comprar / Vender', action: () => setModal('market') },
                { icon: '🏗️', label: 'Construir', action: () => setModal('build') },
                { icon: worldBus.ownedCar ? '🔑' : '🛒', label: worldBus.ownedCar ? 'Carro' : 'Stand de Carros', action: () => setModal('cars') },
                { icon: '💼', label: 'Empregos', action: () => setModal('jobs') },
                { icon: '👥', label: 'Amigos', action: () => openPhone('friends') },
                { icon: '🚕', label: 'Táxi', action: () => setModal('taxi') },
                { icon: '🏛️', label: 'Presidente', action: () => setModal('president') },
                { icon: '🔐', label: 'Cofre Blue', action: () => setModal('vault') },
                { icon: '🧠', label: 'Blue MIND', action: () => setModal('blueMind') },
                { icon: '🎪', label: 'Eventos', action: () => setModal('events') },
                { icon: '📢', label: 'Anunciar', action: () => setModal('ads') },
                { icon: '👕', label: 'Personagem', action: () => setModal('character') },
                { icon: '✈️', label: inFlight ? 'Aterrar' : nearAirport ? 'Apanhar voo' : 'Voo', action: () => (inFlight ? endFlight() : startFlight(AIRPORT_POS.x - 260, AIRPORT_POS.z + 320, 320, 30)) },
              ].map((a: any) => (
                <button
                  key={a.label}
                  disabled={a.disabled}
                  onClick={() => {
                    setSheet(false);
                    a.action();
                  }}
                  className={`flex flex-col items-center gap-1.5 px-2 py-3 rounded-2xl border transition active:scale-95 ${a.disabled ? 'opacity-40 border-slate-800 bg-slate-900/60' : 'border-slate-700 bg-slate-900/80 hover:border-cyan-500/50'}`}
                >
                  <span className="text-xl">{a.icon}</span>
                  <span className="text-[9px] font-bold text-slate-300 text-center leading-tight">{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modais */}
      {modal === 'build' && <BuildModal onClose={() => setModal(null)} />}
      {modal === 'taxi' && <TaxiModal onClose={() => setModal(null)} />}
      {modal === 'jobs' && <JobsModal onClose={() => setModal(null)} />}
      {modal === 'marketLand' && <LandMarketModal onClose={() => setModal(null)} />}
      {modal === 'marketShop' && <MarketplaceModal onClose={() => setModal(null)} />}
      {modal === 'cars' && <CarShopModal onClose={() => setModal(null)} />}
      {modal === 'president' && <PresidentModal onClose={() => setModal(null)} />}
      {modal === 'vault' && <BlueVaultModal onClose={() => setModal(null)} />}
      {modal === 'blueMind' && <BlueMindChatModal onClose={() => setModal(null)} />}
      {modal === 'events' && <EventsModal onClose={() => setModal(null)} />}
      {modal === 'ads' && <AdSlotsModal onClose={() => setModal(null)} />}
      {modal === 'character' && <CharacterShopModal onClose={() => setModal(null)} />}
      {modal === 'market' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-md w-full mx-4 bg-slate-900 border border-violet-500/40 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black text-violet-300">💰 Comprar / Vender</h2>
              <button onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-200">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => { setModal('marketLand'); }} className="p-4 rounded-2xl border border-emerald-500/40 bg-emerald-950/60 hover:bg-emerald-900/60 transition text-left">
                <div className="text-2xl">🏘️</div>
                <div className="font-bold text-sm text-emerald-300 mt-1">Mercado de Terrenos</div>
                <div className="text-[10px] text-slate-400 mt-0.5">terreno, indo às lojas de venta</div>
              </button>
              <button onClick={() => { setModal('marketShop'); }} className="p-4 rounded-2xl border border-fuchsia-500/40 bg-fuchsia-950/60 hover:bg-fuchsia-900/60 transition text-left">
                <div className="text-2xl">🛒</div>
                <div className="font-bold text-sm text-fuchsia-300 mt-1">Produtos & Roupas</div>
                <div className="text-[10px] text-slate-400 mt-0.5">mercado de todo tipo</div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
