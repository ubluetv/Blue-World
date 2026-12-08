/**
 * NpcLayer — pedestres com vida própria + carros autônomos.
 *
 * Cada NPC tem identidade (nome, profissão, aparência, saudações).
 * Quando o jogador cruza com um NPC, aparece um balão "Olá!" e o NPC
 * fica registado em worldBus.nearbyNpc — pode-se conversar com ele
 * mesmo a caminho do destino.
 */
import { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { NPC_PERSONAS, GENERIC_GREETINGS, type NpcPersona } from './npcSocial';
import { bubbleTexture } from './textures';
import { NpcAvatar, npcVariantFor } from './NpcAvatar';

type Walker = {
  mesh?: THREE.Group;
  bubble?: THREE.Sprite;
  target: THREE.Vector2;
  speed: number;
  color: string;
  phase: number;
  persona: NpcPersona;
  greeting: string;
  /** já foi saludado neste encontro */
  greeted: boolean;
  lastDist: number;
};

const GREET_DISTANCE = 9; // metros para dizer olá
const TALK_DISTANCE = 6;

function pickRandomTarget(from?: THREE.Vector2): THREE.Vector2 {
  const margin = 30;
  return new THREE.Vector2(
    (Math.random() * 2 - 1) * (130 - margin),
    (Math.random() * 2 - 1) * (130 - margin)
  ).add(new THREE.Vector2(from?.x ?? 0, from?.y ?? 0).multiplyScalar(0));
}

export function NpcLayer() {
  const walkers = useMemo<Walker[]>(() => {
    const list: Walker[] = [];
    for (let i = 0; i < NPC_PERSONAS.length + 10; i++) {
      const persona = NPC_PERSONAS[i % NPC_PERSONAS.length];
      list.push({
        target: pickRandomTarget(),
        speed: 1.4 + Math.random() * 2.2,
        color: persona.color,
        phase: Math.random() * Math.PI * 2,
        persona,
        greeting: i < NPC_PERSONAS.length ? persona.greeting : GENERIC_GREETINGS[i % GENERIC_GREETINGS.length],
        greeted: false,
        lastDist: 999,
      });
    }
    return list;
  }, []);
  const container = useRef<THREE.Group>(null!);
  const initialized = useRef(false);
  const [, force] = useState(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);

    if (!initialized.current && container.current) {
      container.current.children.forEach((child, i) => {
        const w = walkers[i];
        if (w) {
          w.mesh = child as THREE.Group;
          w.bubble = child.getObjectByName('bubble') as THREE.Sprite;
          const start = pickRandomTarget();
          child.position.set(start.x, 0, start.y);
        }
      });
      initialized.current = true;
    }

    // holder mutável (o TS não acompanha atribuições dentro do forEach)
    const nearest: { w: Walker | null; dist: number } = { w: null, dist: Infinity };

    walkers.forEach((w) => {
      const m = w.mesh;
      if (!m) return;
      const talking = worldBus.conversation.open && worldBus.conversation.npcId === w.persona.id;
      const dPlayer = Math.hypot(m.position.x - worldBus.playerX, m.position.z - worldBus.playerZ);

      if (talking) {
        // O NPC pára e olha para o jogador enquanto a conversa está aberta.
        const pdx = worldBus.playerX - m.position.x;
        const pdz = worldBus.playerZ - m.position.z;
        const face = Math.atan2(pdx, pdz);
        const diff = ((face - m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        m.rotation.y += diff * Math.min(1, dt * 8);
        if (w.bubble) w.bubble.visible = false;
      } else {
        const dx = w.target.x - m.position.x;
        const dz = w.target.y - m.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.2) {
          w.target = pickRandomTarget();
        } else {
          m.position.x += (dx / dist) * w.speed * dt;
          m.position.z += (dz / dist) * w.speed * dt;
          const rot = Math.atan2(dx, dz);
          const diff = ((rot - m.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          m.rotation.y += diff * Math.min(1, dt * 8);
        }
      }
      // O avatar anima pernas, braços e tronco a partir da sua própria fase.
      m.position.y = 0;

      // ——— Saudação ao cruzar ———
      // NPCs muito longe não são desenhados (poupa GPU em telemóveis).
      m.visible = dPlayer < 190;
      if (dPlayer < GREET_DISTANCE) {
        if (!talking && !w.greeted) {
          w.greeted = true;
          if (w.bubble) {
            w.bubble.material.map = bubbleTexture('Olá!', 'Quer falar?', '#38bdf8');
            w.bubble.material.needsUpdate = true;
            w.bubble.visible = true;
          }
          force((v) => v + 1);
        }
        if (dPlayer < nearest.dist) { nearest.dist = dPlayer; nearest.w = w; }
      } else if (dPlayer > GREET_DISTANCE * 1.8) {
        // afastou-se: volta a poder cumprimentar mais tarde
        if (w.greeted) {
          w.greeted = false;
          if (w.bubble) w.bubble.visible = false;
        }
      }
    });

    // Regista o NPC mais próximo para a UI de conversa
    if (nearest.w && nearest.dist < TALK_DISTANCE) {
      const p = nearest.w.persona;
      worldBus.nearbyNpc = {
        id: p.id,
        name: p.name,
        profession: p.profession,
        greeting: nearest.w.greeting,
        x: nearest.w.mesh!.position.x,
        z: nearest.w.mesh!.position.z,
        dist: nearest.dist,
        greeted: nearest.w.greeted,
        color: p.color,
      };
    } else if (worldBus.nearbyNpc) {
      const d = Math.hypot(
        worldBus.nearbyNpc.x - worldBus.playerX,
        worldBus.nearbyNpc.z - worldBus.playerZ
      );
      if (d > TALK_DISTANCE * 1.6) worldBus.nearbyNpc = null;
    }
  });

  return (
    <group ref={container}>
      {walkers.map((w, i) => (
        <group key={`npc-${i}`}>
          {/* Balão de saudação */}
          <sprite name="bubble" position={[0, 2.08, 0]} scale={[3.1, 1.16, 1]} visible={false}>
            <spriteMaterial map={bubbleTexture('Olá!', 'Quer falar?', '#38bdf8')} transparent depthWrite={false} toneMapped={false} />
          </sprite>

          <NpcAvatar
            seed={`${w.persona.id}-${i}`}
            skin={w.persona.skin}
            hair={w.persona.hair}
            shirt={w.persona.color}
            variant={npcVariantFor(w.persona.profession)}
            glasses={w.persona.glasses}
            cap={w.persona.cap}
            phase={w.phase}
            scale={0.98}
          />
        </group>
      ))}
    </group>
  );
}

// ——— Carros autônomos (modelos diferentes, táxis param e apanham passageiros) ———
type CarKind = 'hatch' | 'sedan' | 'suv' | 'van' | 'sport' | 'taxi';

type Car = {
  axis: 'x' | 'z';
  lane: number;
  dir: 1 | -1;
  pos: number;
  speed: number;
  baseSpeed: number;
  color: string;
  kind: CarKind;
  isTaxi: boolean;
  stopTimer: number; // >0 = parado a apanhar passageiro
  parked?: boolean;
  locked?: boolean;
};

/** Dimensões por modelo — dá diferença real entre carros */
const CAR_DIMS: Record<CarKind, { w: number; bodyH: number; len: number; cabinH: number; cabinLen: number; clear: number; wheel: number; cabinY: number }> = {
  hatch: { w: 1.85, bodyH: 0.52, len: 3.5, cabinH: 0.58, cabinLen: 1.9, clear: 0.16, wheel: 0.26, cabinY: 0.88 },
  sedan: { w: 1.95, bodyH: 0.56, len: 4.15, cabinH: 0.62, cabinLen: 2.1, clear: 0.18, wheel: 0.28, cabinY: 0.93 },
  suv: { w: 2.05, bodyH: 0.72, len: 4.6, cabinH: 0.72, cabinLen: 2.5, clear: 0.28, wheel: 0.32, cabinY: 1.12 },
  van: { w: 2.1, bodyH: 0.95, len: 5.1, cabinH: 0.85, cabinLen: 3.4, clear: 0.24, wheel: 0.3, cabinY: 1.2 },
  sport: { w: 1.92, bodyH: 0.44, len: 4.3, cabinH: 0.5, cabinLen: 1.7, clear: 0.1, wheel: 0.29, cabinY: 0.8 },
  taxi: { w: 1.95, bodyH: 0.56, len: 4.15, cabinH: 0.64, cabinLen: 2.1, clear: 0.18, wheel: 0.28, cabinY: 0.94 },
};

function CarMesh({ color, kind }: { color: string; kind: CarKind }) {
  const d = CAR_DIMS[kind];
  const wheelZ = d.len * 0.3;
  const wheelX = d.w / 2 - 0.03;
  return (
    <>
      {/* Chassis / carroçaria arredondada */}
      <RoundedBox
        args={[d.w, d.bodyH, d.len]}
        radius={0.09}
        smoothness={2}
        castShadow
        position={[0, 0.36 + d.clear * 0.2, 0]}
      >
        <meshStandardMaterial color={color} metalness={0.68} roughness={0.22} />
      </RoundedBox>
      {/* Saias laterais */}
      <mesh castShadow position={[0, 0.28 + d.clear * 0.15, 0]}>
        <boxGeometry args={[d.w * 0.99, 0.09, d.len * 0.86]} />
        <meshStandardMaterial color="#0f172a" metalness={0.35} roughness={0.75} />
      </mesh>
      {/* Capô / frente inclinado */}
      <RoundedBox
        args={[d.w * 0.93, d.bodyH * 0.46, d.len * 0.28]}
        radius={0.06}
        smoothness={2}
        castShadow
        rotation={[0.075, 0, 0]}
        position={[0, 0.36 + d.bodyH * 0.3, d.len / 2 - d.len * 0.16]}
      >
        <meshStandardMaterial color={color} metalness={0.62} roughness={0.26} />
      </RoundedBox>
      {/* Mala / traseira inclinada */}
      <RoundedBox
        args={[d.w * 0.93, d.bodyH * 0.44, d.len * 0.22]}
        radius={0.06}
        smoothness={2}
        castShadow
        rotation={[-0.06, 0, 0]}
        position={[0, 0.36 + d.bodyH * 0.28, -(d.len / 2 - d.len * 0.13)]}
      >
        <meshStandardMaterial color={color} metalness={0.62} roughness={0.26} />
      </RoundedBox>
      {/* Cabine / vidros fumados */}
      <RoundedBox
        args={[d.w * 0.85, d.cabinH, d.cabinLen]}
        radius={0.13}
        smoothness={2}
        castShadow
        position={[0, d.cabinY, -d.len * 0.06]}
      >
        <meshStandardMaterial color="#38bdf8" metalness={0.92} roughness={0.06} transparent opacity={0.48} />
      </RoundedBox>
      {/* Tejadilho */}
      <RoundedBox
        args={[d.w * 0.86, 0.075, d.cabinLen * 1.01]}
        radius={0.035}
        smoothness={2}
        castShadow
        position={[0, d.cabinY + d.cabinH / 2, -d.len * 0.06]}
      >
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.32} />
      </RoundedBox>
      {/* Pilares A/B/C escuros */}
      {[-1, 1].map((side) => (
        <mesh key={`pillar-${side}`} position={[side * d.w * 0.425, d.cabinY, -d.len * 0.06]}>
          <boxGeometry args={[0.025, d.cabinH * 0.96, 0.06]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      {/* Para-choques */}
      <RoundedBox args={[d.w * 0.98, 0.16, 0.22]} radius={0.05} smoothness={2} position={[0, 0.3, d.len / 2 - 0.03]}>
        <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[d.w * 0.98, 0.16, 0.2]} radius={0.05} smoothness={2} position={[0, 0.3, -d.len / 2 + 0.03]}>
        <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.6} />
      </RoundedBox>
      {/* Sinal de táxi + faixa lateral */}
      {kind === 'taxi' && (
        <>
          <mesh position={[0, d.cabinY + d.cabinH / 2 + 0.14, -d.len * 0.06]}>
            <boxGeometry args={[0.6, 0.2, 0.3]} />
            <meshBasicMaterial color="#fef08a" toneMapped={false} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`taxi-stripe-${side}`} position={[side * (d.w / 2 + 0.008), 0.52, 0]}>
              <boxGeometry args={[0.012, 0.12, d.len * 0.62]} />
              <meshStandardMaterial color="#0f172a" roughness={0.7} />
            </mesh>
          ))}
        </>
      )}
      {/* Detalhes desportivos */}
      {kind === 'sport' && (
        <>
          <mesh castShadow position={[0, 0.36 + d.bodyH * 0.52 + 0.16, -d.len / 2 + 0.16]}>
            <boxGeometry args={[d.w * 0.78, 0.045, 0.3]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`spoiler-strut-${side}`} position={[side * d.w * 0.3, 0.36 + d.bodyH * 0.52 + 0.08, -d.len / 2 + 0.16]}>
              <boxGeometry args={[0.04, 0.16, 0.16]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          ))}
          <mesh position={[0, 0.22, d.len / 2 + 0.04]}>
            <boxGeometry args={[d.w * 0.82, 0.05, 0.16]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.35} />
          </mesh>
        </>
      )}
      {/* Barras de tejadilho em SUV/van */}
      {(kind === 'suv' || kind === 'van') &&
        [-1, 1].map((side) => (
          <mesh key={`rail-${side}`} castShadow position={[side * d.w * 0.33, d.cabinY + d.cabinH / 2 + 0.06, -d.len * 0.06]}>
            <boxGeometry args={[0.05, 0.05, d.cabinLen * 0.82]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      {/* Escape duplo */}
      {[-1, 1].map((side) => (
        <mesh key={`exhaust-${side}`} position={[side * d.w * 0.26, 0.2, -d.len / 2 - 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.16, 8]} />
          <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
        </mesh>
      ))}
      {/* Faróis dianteiros com brilho real */}
      <mesh position={[-d.w * 0.32, 0.42, d.len / 2 + 0.015]}>
        <boxGeometry args={[0.42, 0.15, 0.06]} />
        <meshStandardMaterial color="#fef9c3" emissive="#fde68a" emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
      <mesh position={[d.w * 0.32, 0.42, d.len / 2 + 0.015]}>
        <boxGeometry args={[0.42, 0.15, 0.06]} />
        <meshStandardMaterial color="#fef9c3" emissive="#fde68a" emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
      {/* Faróis traseiros (acendem ao travar) */}
      <mesh userData={{ brakeLight: true }} position={[-d.w * 0.32, 0.43, -d.len / 2 - 0.015]}>
        <boxGeometry args={[0.38, 0.15, 0.06]} />
        <meshBasicMaterial color="#7f1d1d" toneMapped={false} />
      </mesh>
      <mesh userData={{ brakeLight: true }} position={[d.w * 0.32, 0.43, -d.len / 2 - 0.015]}>
        <boxGeometry args={[0.38, 0.15, 0.06]} />
        <meshBasicMaterial color="#7f1d1d" toneMapped={false} />
      </mesh>
      {/* Rodas + jantes (o grupo interno roda com a velocidade) */}
      {[[-wheelX, wheelZ], [wheelX, wheelZ], [-wheelX, -wheelZ], [wheelX, -wheelZ]].map(([wx, wz], wi) => (
        <group key={wi} position={[wx, d.wheel, wz]}>
          <group userData={{ wheelSpin: true }}>
            <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[d.wheel, d.wheel, 0.24, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.25} roughness={0.82} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[d.wheel * 0.56, d.wheel * 0.56, 0.25, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.14} />
            </mesh>
            {[0, Math.PI / 2].map((rot, si) => (
              <mesh key={`spoke-${si}`} rotation={[rot, 0, 0]}>
                <boxGeometry args={[0.26, d.wheel * 0.92, 0.035]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
      {/* Grelha dianteira */}
      <mesh position={[0, 0.3, d.len / 2 + 0.02]}>
        <boxGeometry args={[d.w * 0.5, 0.16, 0.04]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Faróis de nevoeiro */}
      {[-d.w * 0.36, d.w * 0.36].map((x, i) => (
        <mesh key={`fog-${i}`} position={[x, 0.24, d.len / 2 + 0.03]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshBasicMaterial color="#fde68a" toneMapped={false} />
        </mesh>
      ))}
      {/* Espelhos laterais */}
      {[-1, 1].map((side) => (
        <mesh key={`mirror-${side}`} castShadow position={[side * (d.w / 2 + 0.08), d.cabinY - 0.06, d.len * 0.1]}>
          <boxGeometry args={[0.16, 0.1, 0.2]} />
          <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* Linhas das portas */}
      {[-1, 1].map((side) => (
        <mesh key={`door-${side}`} position={[side * (d.w / 2 + 0.006), 0.55, -d.len * 0.03]}>
          <boxGeometry args={[0.01, 0.34, d.len * 0.42]} />
          <meshStandardMaterial color="#0f172a" roughness={0.8} />
        </mesh>
      ))}
      {/* Limpa-para-brisas */}
      <mesh position={[0, d.cabinY - 0.02, d.len * 0.12]} rotation={[0, 0, 0.35]}>
        <boxGeometry args={[0.62, 0.018, 0.018]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      {/* Placa de matrícula */}
      <mesh position={[0, 0.26, -d.len / 2 - 0.03]}>
        <boxGeometry args={[0.44, 0.14, 0.03]} />
        <meshStandardMaterial color="#e2e8f0" emissive="#94a3b8" emissiveIntensity={0.2} />
      </mesh>
      {/* Brilho subtil por baixo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <planeGeometry args={[d.w * 0.9, d.len * 0.9]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} toneMapped={false} />
      </mesh>
    </>
  );
}

/** Rotação correta: o modelo aponta para +z */
function carRot(car: Car): number {
  if (car.axis === 'x') return car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  return car.dir > 0 ? 0 : Math.PI;
}

export function CarLayer() {
  const cars = useMemo<Car[]>(() => {
    const palette = ['#ef4444', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6', '#f97316', '#e2e8f0', '#14b8a6', '#0ea5e9', '#f43f5e'];
    const kinds: CarKind[] = ['sedan', 'hatch', 'suv', 'sport', 'van', 'sedan', 'hatch', 'suv'];
    // 4 avenidas em anel (x = ±42 e z = ±42), 2 faixas por sentido em cada
    const configs: Array<{ axis: 'x' | 'z'; lane: number; dir: 1 | -1 }> = [];
    for (const road of [-42, 42]) {
      for (const off of [-5.6, -2.4]) configs.push({ axis: 'x', lane: road + off, dir: 1 });
      for (const off of [2.4, 5.6]) configs.push({ axis: 'x', lane: road + off, dir: -1 });
      for (const off of [-5.6, -2.4]) configs.push({ axis: 'z', lane: road + off, dir: 1 });
      for (const off of [2.4, 5.6]) configs.push({ axis: 'z', lane: road + off, dir: -1 });
    }
    const list: Car[] = [];
    configs.forEach((cfg, laneIdx) => {
      const isTaxi = laneIdx === 0 || laneIdx === 9 || laneIdx === 5;
      const kind = isTaxi ? 'taxi' : kinds[laneIdx % kinds.length];
      const sp = (isTaxi ? 9 : 11) + (laneIdx % 3) * 2.4 + (kind === 'sport' ? 8 : kind === 'van' ? -2.5 : 0);
      list.push({
        ...cfg,
        kind,
        // espaçamento inicial distinto por faixa (sem sobreposição)
        pos: -116 + (laneIdx * 13) % 232,
        speed: sp,
        baseSpeed: sp,
        color: isTaxi ? '#facc15' : palette[laneIdx % palette.length],
        isTaxi,
        stopTimer: 0,
      });
    });
    // Carros estacionados — podem ser roubados; alguns têm alarme (nível 2).
    const parked: Array<{ x: number; z: number; kind: CarKind; color: string; locked?: boolean }> = [
      { x: 14, z: 20, kind: 'sedan', color: '#94a3b8' },
      { x: -18, z: 16, kind: 'hatch', color: '#22d3ee' },
      { x: 20, z: -16, kind: 'sport', color: '#ef4444', locked: true },
      { x: -24, z: -18, kind: 'suv', color: '#a78bfa' },
      { x: 30, z: 10, kind: 'sedan', color: '#10b981', locked: true },
      { x: -30, z: 8, kind: 'van', color: '#f59e0b' },
      { x: 8, z: -26, kind: 'hatch', color: '#f472b6' },
      { x: -8, z: 28, kind: 'sport', color: '#38bdf8', locked: true },
    ];
    parked.forEach((p, i) => {
      list.push({
        axis: 'z',
        lane: p.x,
        pos: p.z,
        dir: 1,
        kind: p.kind,
        speed: 0,
        baseSpeed: 0,
        color: p.color,
        isTaxi: false,
        stopTimer: 0,
        parked: true,
        locked: !!p.locked,
      });
    });
    return list;
  }, []);
  const group = useRef<THREE.Group>(null!);
  const inited = useRef(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (!inited.current && group.current) {
      worldBus.cars = cars.map((car, i) => {
        const x = car.axis === 'x' ? car.pos : car.lane;
        const z = car.axis === 'x' ? car.lane : car.pos;
        const rot = carRot(car);
        if (group.current.children[i]) group.current.children[i].position.set(x, 0.7, z);
        return { id: `car-${i}`, x, z, rot, color: car.color, kind: car.kind, parked: car.parked, locked: car.locked, stolen: false };
      });
      inited.current = true;
    }
    cars.forEach((car, i) => {
      const child = group.current?.children[i];
      if (!child) return;
      // Se o jogador conduz este carro, ele segue a posição do player (worldBus).
      // O modelo visível é o carro detalhado do PlayerR3F — escondemos este
      // para não haver dois carros sobrepostos.
      if (worldBus.driving && worldBus.drivenCarIndex === i && worldBus.cars[i]) {
        const wc = worldBus.cars[i];
        child.visible = false;
        child.position.set(wc.x, 0.7, wc.z);
        child.rotation.y = wc.rot;
        car.pos = car.axis === 'x' ? wc.x : wc.z;
        car.lane = car.axis === 'x' ? wc.z : wc.x;
        car.stopTimer = 0;
        return;
      }
      child.visible = true;
      // Táxis/NPCs: às vezes param para apanhar passageiro
      if (car.stopTimer > 0) {
        car.stopTimer -= dt;
        car.speed = 0;
      } else {
        car.speed = car.baseSpeed;
        if (car.isTaxi && Math.random() < 0.003) {
          car.stopTimer = 2.5 + Math.random() * 3; // para 2.5-5.5s
        }
      }
      car.pos += car.speed * car.dir * dt;
      if (car.pos > 120) car.pos = -120;
      if (car.pos < -120) car.pos = 120;
      let x: number, z: number, rot: number;
      if (car.axis === 'x') {
        x = car.pos; z = car.lane; rot = carRot(car);
        child.position.set(x, 0.7, z);
      } else {
        x = car.lane; z = car.pos; rot = carRot(car);
        child.position.set(x, 0.7, z);
      }
      child.rotation.y = rot;
      if (worldBus.cars[i]) { worldBus.cars[i].x = x; worldBus.cars[i].z = z; worldBus.cars[i].rot = rot; }

      // Rodas a girar com a velocidade + luzes de travão.
      if (!child.userData.__wheels) {
        const wheels: THREE.Object3D[] = [];
        const brakes: THREE.Mesh[] = [];
        child.traverse((o: any) => {
          if (o.userData?.wheelSpin) wheels.push(o);
          if (o.userData?.brakeLight) brakes.push(o);
        });
        child.userData.__wheels = wheels;
        child.userData.__brakes = brakes;
      }
      const wheels = child.userData.__wheels as THREE.Object3D[];
      const wheelSpin = (car.speed * dt) / Math.max(0.18, CAR_DIMS[car.kind].wheel);
      for (const w of wheels) w.rotation.x -= wheelSpin;
      const braking = car.stopTimer > 0 || car.speed < 0.6;
      for (const b of child.userData.__brakes as THREE.Mesh[]) {
        const mat = b.material as THREE.MeshBasicMaterial;
        mat.color.setHex(braking ? 0xff2d2d : 0x7f1d1d);
      }
    });
  });

  return (
    <group ref={group}>
      {cars.map((c, i) => (
        <group key={`car-${i}`}>
          <CarMesh color={c.color} kind={c.kind} />
        </group>
      ))}
    </group>
  );
}
