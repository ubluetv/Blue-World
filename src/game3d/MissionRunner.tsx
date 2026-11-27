/**
 * MissionRunner — Motor das missões.
 *
 * Fica a vigiar a posição do jogador e o objetivo ativo:
 *  • define o destino do GPS (worldBus.waypointLocationId)
 *  • quando o jogador chega ao local, valida e avança a missão
 *
 * Está fora do loop 3D para não causar re-renders a cada frame.
 */
import { useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from './worldBus';
import { locationById } from './worldMap';

export function MissionRunner() {
  const { currentMission, currentObjective, advanceMission, markMissionAction }: any = useGame();
  const actionsRef = useRef<Set<string>>(new Set());

  // Ações registadas por outros módulos (aceitar vaga, comprar terreno…)
  useEffect(() => {
    const onAction = (e: Event) => {
      const action = (e as CustomEvent).detail?.action;
      if (typeof action === 'string') {
        actionsRef.current.add(action);
        markMissionAction?.(action);
      }
    };
    window.addEventListener('bw:mission-action', onAction);
    return () => window.removeEventListener('bw:mission-action', onAction);
  }, [markMissionAction]);

  // GPS: aponta para o objetivo ativo
  useEffect(() => {
    const target = currentObjective?.targetLocationId ?? null;
    worldBus.waypointLocationId = target;
    if (!target) worldBus.route = [];
  }, [currentObjective?.targetLocationId]);

  // Vigia a chegada ao destino
  useEffect(() => {
    const t = setInterval(() => {
      const obj = currentObjective;
      if (!obj) return;
      const loc = locationById(obj.targetLocationId);
      if (!loc) return;
      const d = Math.hypot(loc.x - worldBus.playerX, loc.z - worldBus.playerZ);
      if (d <= obj.radius) {
        // objetivo sem ação especial → cumpre automaticamente
        if (!obj.action || obj.action === 'none') {
          advanceMission();
        } else if (actionsRef.current.has(obj.action)) {
          advanceMission(obj.action);
        }
      }
    }, 500);
    return () => clearInterval(t);
  }, [currentObjective?.id, currentObjective?.targetLocationId, advanceMission]);

  return null;
}

/** Helper para os modais avisarem o MissionRunner de uma ação */
export function notifyMissionAction(action: string) {
  window.dispatchEvent(new CustomEvent('bw:mission-action', { detail: { action } }));
}
