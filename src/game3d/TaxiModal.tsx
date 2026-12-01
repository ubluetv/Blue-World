/**
 * TaxiModal — Chamar Táxi com viagem CONDUZIDA (estilo FPS: vês o percurso).
 *  • Pontos da cidade (praça, mercado, praia…) → o táxi conduz até lá
 *  • Outras cidades → o táxi conduz até à saída e chegas à cidade escolhida
 *  • Tarifa paga em Blue Coins; taxista é um emprego real no mundo
 */
import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus, startRide, requestTeleport, callTaxiToPlayer } from './worldBus';
import { sound } from '../utils/audio';

const CITY_SPOTS = [
  { name: 'Praça Central', x: 0, z: 0, emoji: '⛲' },
  { name: 'Mercado Municipal', x: 24, z: 24, emoji: '🛒' },
  { name: 'Zona Bancária', x: -70, z: -40, emoji: '🏦' },
  { name: 'Orla / Praia', x: 80, z: 80, emoji: '🏖️' },
  { name: 'Zona Industrial', x: -90, z: 70, emoji: '🏭' },
];

export function TaxiModal({ onClose }: { onClose: () => void }) {
  const { player, cities, selectedCityId, setSelectedCityId, spendBC, spawnFloatingCash }: any = useGame();
  const [going, setGoing] = useState<string | null>(null);
  const [eta, setEta] = useState(0);
  const BASE_FARE = 40;

  const rideTo = (label: string, toX: number, toZ: number, fare: number, onArrive: () => void, dur = 4.2) => {
    if (!spendBC(fare, `🚕 Táxi — ${label}`)) return;
    callTaxiToPlayer();
    setGoing(label);
    setEta(Math.ceil(dur) + 4);
    let started = false;
    let rideStart = 0;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const pickup = worldBus.taxiPickup;
      if (pickup.active && pickup.arrived && !started) {
        started = true;
        rideStart = Date.now();
        worldBus.carColor = '#facc15';
        startRide(toX, toZ, dur, () => {
          pickup.active = false;
          onArrive();
          worldBus.carColor = worldBus.ownedCar?.color || '#22d3ee';
          sound.playChime();
        });
      }
      const left = started
        ? Math.max(0, Math.ceil(dur - (Date.now() - rideStart) / 1000))
        : Math.max(0, 5 - Math.round((Date.now() - startedAt) / 1000));
      setEta(left);
      if (started && left <= 0) {
        clearInterval(timer);
        setGoing(null);
        onClose();
      }
    }, 300);
  };

  const goSpot = (spot: typeof CITY_SPOTS[number]) => {
    const dist = Math.hypot(spot.x - worldBus.playerX, spot.z - worldBus.playerZ);
    const fare = BASE_FARE + Math.round(dist * 0.6);
    rideTo(spot.name, spot.x, spot.z, fare, () => {
      spawnFloatingCash?.(`✅ Chegaste: ${spot.name}`, 50, 42, '#22d3ee');
    }, 3.6);
  };

  const goCity = (city: any) => {
    const fare = BASE_FARE + 60 + Math.round((city.population || 10000) / 20000);
    rideTo(`Viagem para ${city.name}`, 60, 60, fare, () => {
      setSelectedCityId?.(city.id);
      requestTeleport?.(0, 12);
      spawnFloatingCash?.(`🌆 Bem-vindo a ${city.name}!`, 50, 42, '#22d3ee');
    }, 4.8);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-md w-full mx-4 bg-slate-900 border border-yellow-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-yellow-300">🚕 Central de Táxi</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>

        {going ? (
          <div className="py-10 text-center">
            <div className="text-5xl animate-bounce">🚕</div>
            <div className="text-sm font-bold text-yellow-300 mt-4">
              {worldBus.taxiPickup.active && !worldBus.taxiPickup.arrived ? 'O táxi está a chegar…' : `A conduzir até ${going}…`}
            </div>
            <div className="text-xs text-slate-400 mt-1">{eta > 0 ? `Chegamos em ${eta}s` : 'Já chegaste!'}</div>
            <div className="mt-4 h-2 w-2/3 mx-auto rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-yellow-400 transition-all" style={{ width: `${Math.max(5, 100 - eta * 20)}%` }} />
            </div>
            <div className="text-[10px] text-slate-500 mt-3">Podes olhar em volta (arrasta o rato) durante a viagem</div>
          </div>
        ) : (
          <>
            <div className="text-xs text-slate-400 mb-3">Tarifa: base {BASE_FARE} BC + distância. O taxista é um jogador/NPC empregado — tu também podes ser taxista em 💼 Empregos.</div>

            <div className="text-[11px] font-bold text-yellow-300 mb-1.5">📍 Pontos nesta cidade</div>
            <div className="space-y-1.5 mb-4">
              {CITY_SPOTS.map((spot) => {
                const dist = Math.hypot(spot.x - worldBus.playerX, spot.z - worldBus.playerZ);
                const fare = BASE_FARE + Math.round(dist * 0.6);
                return (
                  <button key={spot.name} onClick={() => goSpot(spot)} disabled={player.blueCoins < fare}
                    className="w-full p-2.5 rounded-xl border border-slate-700 bg-slate-950/60 hover:bg-slate-800/80 flex items-center justify-between text-left transition disabled:opacity-40">
                    <span className="text-xs text-slate-200">{spot.emoji} {spot.name}</span>
                    <span className="text-amber-300 font-mono text-xs font-bold">{fare} BC</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] font-bold text-yellow-300 mb-1.5">🌆 Outras cidades</div>
            <div className="space-y-1.5">
              {cities.filter((c: any) => c.id !== selectedCityId).map((city: any) => {
                const fare = BASE_FARE + 60 + Math.round((city.population || 10000) / 20000);
                return (
                  <button key={city.id} onClick={() => goCity(city)} disabled={player.blueCoins < fare}
                    className="w-full p-2.5 rounded-xl border border-slate-700 bg-slate-950/60 hover:bg-slate-800/80 flex items-center justify-between text-left transition disabled:opacity-40">
                    <div>
                      <div className="font-bold text-xs text-slate-100">{city.name}</div>
                      <div className="text-[9px] text-slate-500">{city.specialization?.slice(0, 28)}</div>
                    </div>
                    <span className="text-amber-300 font-mono text-xs font-bold">{fare} BC</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
