/**
 * ProfessionController — Mecânicas das profissões jogáveis.
 *
 *  • TAXISTA:     NPC fazem sinal perto do carro → E apanha → leva ao destino
 *  • ESTAFETA:    encomenda aparece no GPS → entrega no prédio → pagamento
 *  • COMERCIANTE: barraca na rua → passers-by param e compram
 */
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import {
  PROFESSIONS,
  DELIVERY_ITEMS,
  DESTINATIONS,
  taxiFare,
  deliveryReward,
} from './professions';
import { locationById, LOCATIONS } from './worldMap';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';

const NPC_NAMES = ['Maria', 'Carlos', 'Sofia', 'Lucas', 'Helena', 'Thiago', 'Inês', 'Rui', 'Amélia', 'Bruno', 'Clara', 'Diogo'];

export function ProfessionController() {
  const { spawnFloatingCash, spendBC }: any = useGame();
  const tick = useRef(0);
  const lastHail = useRef(0);

  // ——— Eventos do mundo para a profession ———
  useEffect(() => {
    const onPickup = () => handlePickup();
    const onDeliver = () => handleDeliver();
    const onStall = () => handleStall();
    window.addEventListener('bw:profession-pickup', onPickup);
    window.addEventListener('bw:profession-deliver', onDeliver);
    window.addEventListener('bw:profession-stall', onStall);
    return () => {
      window.removeEventListener('bw:profession-pickup', onPickup);
      window.removeEventListener('bw:profession-deliver', onDeliver);
      window.removeEventListener('bw:profession-stall', onStall);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    tick.current += dt;
    const p = worldBus.profession;
    if (!p.id) return;

    // ——— TAXISTA ———
    if (p.id === 'taxista') {
      // passageiro a bordo: progresso até ao destino
      if (p.passenger && p.passenger.state === 'a bordo') {
        const d = Math.hypot(p.passenger.toX - worldBus.playerX, p.passenger.toZ - worldBus.playerZ);
        const total = Math.max(1, p.passenger.distance);
        p.passenger.progress = Math.max(0, Math.min(1, 1 - d / total));
        // chegou?
        if (d < 14) {
          const fare = p.passenger.fare;
          p.passenger.state = 'entregue';
          spawnFloatingCash?.(`🚕 Viagem concluída — ${p.passenger.name} · +${fare} BC`, 50, 36, '#facc15');
          sound?.playCashRain?.();
          p.passenger = null;
        }
      } else if (!p.passenger) {
        // gera passageiros a fazer sinal perto do jogador (se estiver a conduzir)
        if (worldBus.driving && tick.current - lastHail.current > 6) {
          lastHail.current = tick.current;
          const ang = Math.random() * Math.PI * 2;
          const dist = 18 + Math.random() * 26;
          const hx = worldBus.playerX + Math.cos(ang) * dist;
          const hz = worldBus.playerZ + Math.sin(ang) * dist;
          const dest = LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)];
          p.hailing = {
            name: NPC_NAMES[Math.floor(Math.random() * NPC_NAMES.length)],
            x: hx,
            z: hz,
            dest: dest.name,
          };
          const d = Math.hypot(dest.x - hx, dest.z - hz);
          p.passenger = {
            id: `taxi-${Date.now()}`,
            name: p.hailing.name,
            fromX: hx,
            fromZ: hz,
            toX: dest.x,
            toZ: dest.z,
            destination: dest.name,
            distance: d,
            fare: taxiFare(d),
            progress: 0,
            state: 'esperando',
          };
        }
        // se afastou muito, o passageiro desiste
        if (p.hailing) {
          const d = Math.hypot(p.hailing.x - worldBus.playerX, p.hailing.z - worldBus.playerZ);
          if (d > 120) {
            p.hailing = null;
            p.passenger = null;
          }
        }
      }
    }

    // ——— ESTAFETA ———
    if (p.id === 'estafeta') {
      if (!p.delivery) {
        // nova encomenda a cada ~25s
        if (tick.current - lastHail.current > 25) {
          lastHail.current = tick.current;
          const dest = LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)];
          const d = Math.hypot(dest.x - worldBus.playerX, dest.z - worldBus.playerZ);
          p.delivery = {
            id: `del-${Date.now()}`,
            item: DELIVERY_ITEMS[Math.floor(Math.random() * DELIVERY_ITEMS.length)],
            fromX: worldBus.playerX,
            fromZ: worldBus.playerZ,
            toX: dest.x,
            toZ: dest.z,
            destination: dest.name,
            reward: deliveryReward(d, true),
            progress: 0,
            state: 'recolhida',
          };
          spawnFloatingCash?.(`📦 Nova encomenda: ${p.delivery.item} → ${p.delivery.destination}`, 50, 38, '#38bdf8');
        }
      } else {
        const d = Math.hypot(p.delivery.toX - worldBus.playerX, p.delivery.toZ - worldBus.playerZ);
        p.delivery.progress = Math.max(0, Math.min(1, 1 - d / Math.max(1, Math.hypot(p.delivery.toX - p.delivery.fromX, p.delivery.toZ - p.delivery.fromZ))));
      }
    }

    // ——— COMERCIANTE ———
    if (p.id === 'comerciante' && p.stall) {
      // clientes chegam ao longo do tempo
      p.stall.customers += dt * 0.25;
      while (p.stall.customers >= 1) {
        p.stall.customers -= 1;
        if (p.stall.stock > 0) {
          p.stall.stock -= 1;
          p.stall.sold += 1;
          p.stall.earnings += p.stall.price;
          spawnFloatingCash?.(`🛒 Venda! +${p.stall.price} BC`, 50, 36, '#e879f9');
          sound?.playCoin?.();
        }
      }
    }
  });

  // ——— Apanhar passageiro ———
  function handlePickup() {
    const p = worldBus.profession;
    if (p.id !== 'taxista' || !p.passenger || p.passenger.state !== 'esperando') return;
    if (!worldBus.driving) {
      spawnFloatingCash?.('🚕 Precisas de estar a conduzir para apanhar o passageiro', 50, 38, '#f59e0b');
      return;
    }
    p.passenger.state = 'a bordo';
    p.hailing = null;
    spawnFloatingCash?.(`🚕 ${p.passenger.name} a bordo — destino: ${p.passenger.destination}`, 50, 36, '#facc15');
    sound?.playChime?.();
  }

  // ——— Entregar encomenda ———
  function handleDeliver() {
    const p = worldBus.profession;
    if (p.id !== 'estafeta' || !p.delivery) return;
    const d = Math.hypot(p.delivery.toX - worldBus.playerX, p.delivery.toZ - worldBus.playerZ);
    if (d > 22) {
      spawnFloatingCash?.('📦 Ainda não chegaste ao destino da encomenda', 50, 38, '#f59e0b');
      return;
    }
    const reward = p.delivery.reward;
    p.delivery.state = 'entregue';
    p.delivery = null;
    spawnFloatingCash?.(`📦 Encomenda entregue! +${reward} BC`, 50, 34, '#22c55e');
    sound?.playCashRain?.();
  }

  // ——— Montar barraca ———
  function handleStall() {
    const p = worldBus.profession;
    if (p.id !== 'comerciante') return;
    if (p.stall) {
      // levantar a barraca
      spawnFloatingCash?.(`🛒 Barraca recolhida — ${p.stall.earnings} BC arrecadados`, 50, 34, '#e879f9');
      p.stall = null;
      return;
    }
    const cost = 150;
    if (spendBC?.(cost, '🛒 Barraca de rua') === false) return;
    p.stall = {
      id: `stall-${Date.now()}`,
      x: worldBus.playerX,
      z: worldBus.playerZ,
      product: 'Produtos Blue',
      price: 60,
      stock: 20,
      sold: 0,
      earnings: 0,
      customers: 0,
    };
    spawnFloatingCash?.('🛒 Barraca montada! Os passers-by vão comprar.', 50, 34, '#e879f9');
    sound?.playChime?.();
  }

  return null;
}

/** Chamadas públicas para os botões da UI */
export const professionActions = {
  pickup: () => window.dispatchEvent(new Event('bw:profession-pickup')),
  deliver: () => window.dispatchEvent(new Event('bw:profession-deliver')),
  stall: () => window.dispatchEvent(new Event('bw:profession-stall')),
};
