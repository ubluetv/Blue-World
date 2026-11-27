/**
 * MissionTracker — Painel de missão ativa.
 * Mostra o objetivo atual, a distância ao destino e o progresso.
 */
import React from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from '../game3d/worldBus';
import { formatDistance, locationById } from '../game3d/worldMap';

export function MissionTracker() {
  const { currentMission, currentObjective, missionState }: any = useGame();
  const [dist, setDist] = React.useState(0);

  React.useEffect(() => {
    const t = setInterval(() => setDist(worldBus.distanceToTarget), 250);
    return () => clearInterval(t);
  }, []);

  if (!currentMission || !currentObjective) return null;

  const loc = locationById(currentObjective.targetLocationId);
  const progress = currentMission.objectives.length > 1
    ? (missionState.objectiveIndex / (currentMission.objectives.length - 1)) * 100
    : 100;

  return (
    <div className="pointer-events-auto w-[min(320px,calc(100vw-1.5rem))] bg-slate-950/90 backdrop-blur-md border border-violet-500/40 rounded-2xl shadow-2xl overflow-hidden">
      <div className="px-3 py-2 bg-gradient-to-r from-violet-950/70 to-slate-900/60 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-base">🎯</span>
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-black text-violet-300 uppercase tracking-widest">
              Missão {currentMission.chapter} · {missionState.objectiveIndex + 1}/{currentMission.objectives.length}
            </div>
            <div className="text-xs font-bold text-slate-100 truncate">{currentMission.title}</div>
          </div>
        </div>
      </div>

      <div className="p-3 space-y-2">
        <div className="flex items-start gap-2">
          <span className="text-cyan-400 text-lg leading-none mt-0.5">▸</span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-slate-200 font-semibold leading-snug">{currentObjective.label}</div>
            {loc && (
              <div className="text-[9px] text-slate-500 mt-0.5 flex items-center gap-1">
                <span>{loc.icon}</span>
                <span className="truncate">{loc.name}</span>
              </div>
            )}
          </div>
          {dist > 0 && (
            <span className="text-[10px] font-mono text-cyan-300 shrink-0">{formatDistance(dist)}</span>
          )}
        </div>

        {/* Barra de progresso da missão */}
        <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>

        {/* Recompensa */}
        <div className="flex items-center justify-between text-[9px]">
          <span className="text-slate-500">Recompensa</span>
          <span className="font-mono text-emerald-300">
            +{currentMission.rewardBC} BC · +{currentMission.rewardReputation} rep
          </span>
        </div>
      </div>
    </div>
  );
}
