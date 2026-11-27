/**
 * RaceOverlay — interface da corrida do Autódromo Blue.
 *
 * Aparece quando o jogador está perto da pista: permite iniciar a corrida,
 * mostra volta/ponto de controlo/tempo em vivo e, no fim, o prémio ganho.
 */
import { useEffect, useState } from 'react';
import { Flag, Trophy, X } from 'lucide-react';
import { endRace, RACE_CHECKPOINTS, startRace, worldBus } from '../game3d/worldBus';
import { getAuthToken } from '../utils/authApi';
import { worldApi } from '../utils/worldApi';

export function RaceOverlay() {
  const [near, setNear] = useState(false);
  const [race, setRace] = useState({ ...worldBus.race });
  const [result, setResult] = useState<{ position: number; prizeBC: number } | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNear(
        !worldBus.interior.inside &&
        Math.hypot(worldBus.playerX - 96, worldBus.playerZ - 96) < 40
      );
      setRace({ ...worldBus.race });
    }, 200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    worldBus.onRaceFinish = (position, prizeBC) => {
      setResult({ position, prizeBC });
      const paid = Math.round(prizeBC / position);
      const token = getAuthToken();
      if (token) {
        worldApi.raceReward(token, prizeBC, position, 'blue-circuit').catch(() => {});
      }
    };
    return () => { worldBus.onRaceFinish = undefined; };
  }, []);

  const begin = () => {
    setResult(null);
    startRace(2);
    worldBus.nearestCar && (worldBus.carColor = worldBus.nearestCar.color);
  };

  if (!near && !race.active && !result) return null;

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[min(420px,calc(100vw-2rem))]">
      <div className="pointer-events-auto rounded-3xl bg-slate-950/95 backdrop-blur-md border border-rose-500/50 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-rose-950/80 to-slate-900/90 border-b border-rose-500/20">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-rose-500 text-white font-black shadow-lg shadow-rose-500/30">
            <Flag size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] uppercase tracking-widest text-rose-300 font-black">Autódromo Blue</div>
            <div className="text-[11px] font-bold text-slate-100">Corrida de carros · 2 voltas</div>
          </div>
          {(race.active || result) && (
            <button
              onClick={() => { endRace(false); setResult(null); }}
              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {!race.active && !result && (
          <div className="px-3 py-3">
            <div className="text-[11px] text-slate-300 leading-relaxed mb-2">
              Entra no carro e dá <b>2 voltas</b> passando pelos pontos luminosos pela ordem.
              O prémio é <b className="text-amber-300">até 8.000 BC</b> — quanto melhor a posição, maior o prémio.
            </div>
            <button
              onClick={begin}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black transition"
            >
              🏁 Iniciar corrida
            </button>
          </div>
        )}

        {race.active && (
          <div className="px-3 py-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-900/80 border border-slate-800 py-2">
                <div className="text-[8px] text-slate-400 uppercase">Volta</div>
                <div className="text-[16px] font-black text-rose-300">{Math.min(race.lap + 1, race.totalLaps)}/{race.totalLaps}</div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-slate-800 py-2">
                <div className="text-[8px] text-slate-400 uppercase">Checkpoint</div>
                <div className="text-[16px] font-black text-amber-300">{race.checkpoint + 1}/{RACE_CHECKPOINTS.length}</div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-slate-800 py-2">
                <div className="text-[8px] text-slate-400 uppercase">Posição</div>
                <div className="text-[16px] font-black text-cyan-300">{race.position}º</div>
              </div>
            </div>
            <div className="text-[9px] text-slate-400 mt-2 text-center">
              Segue o anel luminoso amarelo. A polícia não intervém na corrida.
            </div>
          </div>
        )}

        {result && (
          <div className="px-3 py-4 text-center">
            <Trophy size={30} className="mx-auto text-amber-300 mb-1" />
            <div className="text-[14px] font-black text-slate-100">Corrida terminada — {result.position}º lugar!</div>
            <div className="text-[12px] text-amber-300 font-bold mt-1">
              +{Math.round(result.prizeBC / result.position).toLocaleString('pt-PT')} BC ganhos
            </div>
            <button
              onClick={() => setResult(null)}
              className="mt-3 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
            >
              Fechar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
