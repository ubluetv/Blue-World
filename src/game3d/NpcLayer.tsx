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
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { NPC_PERSONAS, GENERIC_GREETINGS, type NpcPersona } from './npcSocial';
import { bubbleTexture } from './textures';

type Walker = {
  mesh?: THREE.Group;
  legL?: THREE.Mesh;
  legR?: THREE.Mesh;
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
    const t = state.clock.elapsedTime;

    if (!initialized.current && container.current) {
      container.current.children.forEach((child, i) => {
        const w = walkers[i];
        if (w) {
          w.mesh = child as THREE.Group;
          w.legL = child.getObjectByName('legL') as THREE.Mesh;
          w.legR = child.getObjectByName('legR') as THREE.Mesh;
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
      // Passeio de caminhada + bob
      const bob = Math.abs(Math.sin(t * 6 + w.phase)) * 0.08;
      const swing = Math.sin(t * 6 + w.phase) * 0.5;
      if (w.legL) w.legL.rotation.x = swing;
      if (w.legR) w.legR.rotation.x = -swing;
      m.position.y = bob;

      // ——— Saudação ao cruzar ———
      const dPlayer = Math.hypot(m.position.x - worldBus.playerX, m.position.z - worldBus.playerZ);
      if (dPlayer < GREET_DISTANCE) {
        if (!w.greeted) {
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
        <group key={`npc-${i}`} scale={[1, 0.94 + (i % 4) * 0.035, 1]}>
          {/* Balão de saudação */}
          <sprite name="bubble" position={[0, 2.25, 0]} scale={[3.4, 1.28, 1]} visible={false}>
            <spriteMaterial map={bubbleTexture('Olá!', 'Quer falar?', '#38bdf8')} transparent depthWrite={false} toneMapped={false} />
          </sprite>

          {/* torso */}
          <mesh castShadow position={[0, 1.06, 0]}>
            <capsuleGeometry args={[0.24, 0.46, 6, 12]} />
            <meshStandardMaterial color={w.color} roughness={0.6} />
          </mesh>
          {/* cabeça + cabelo */}
          <mesh castShadow position={[0, 1.53, 0]}>
            <sphereGeometry args={[0.17, 16, 12]} />
            <meshStandardMaterial color={w.persona.skin} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.63, -0.01]} scale={[1, 0.62, 1]}>
            <sphereGeometry args={[0.18, 14, 10]} />
            <meshStandardMaterial color={w.persona.hair} roughness={0.9} />
          </mesh>
          {/* Óculos */}
          {w.persona.glasses && (
            <group position={[0, 1.55, 0.13]}>
              {[-0.07, 0.07].map((gx, k) => (
                <mesh key={k} position={[gx, 0, 0]}>
                  <torusGeometry args={[0.055, 0.014, 6, 14]} />
                  <meshStandardMaterial color="#111827" metalness={0.6} roughness={0.3} />
                </mesh>
              ))}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[0.045, 0.012, 0.012]} />
                <meshStandardMaterial color="#111827" metalness={0.6} roughness={0.3} />
              </mesh>
            </group>
          )}
          {/* boné / chapéu */}
          {w.persona.cap && (
            <group position={[0, 1.7, 0]}>
              <mesh><cylinderGeometry args={[0.19, 0.19, 0.09, 12]} /><meshStandardMaterial color={w.color} roughness={0.6} /></mesh>
              <mesh position={[0, -0.02, 0.13]}><boxGeometry args={[0.3, 0.03, 0.18]} /><meshStandardMaterial color={w.color} roughness={0.6} /></mesh>
            </group>
          )}
          {/* braços */}
          <mesh castShadow position={[-0.31, 1.06, 0]} rotation={[0, 0, 0.12]}>
            <capsuleGeometry args={[0.075, 0.4, 4, 8]} />
            <meshStandardMaterial color={w.color} roughness={0.65} />
          </mesh>
          <mesh castShadow position={[0.31, 1.06, 0]} rotation={[0, 0, -0.12]}>
            <capsuleGeometry args={[0.075, 0.4, 4, 8]} />
            <meshStandardMaterial color={w.color} roughness={0.65} />
          </mesh>
          {/* mochila / pasta */}
          {i % 6 === 2 && (
            <mesh castShadow position={[0, 1.02, -0.24]}>
              <boxGeometry args={[0.3, 0.42, 0.16]} />
              <meshStandardMaterial color="#334155" roughness={0.7} />
            </mesh>
          )}
          {/* pernas (pivô na anca) */}
          <group name="legL" position={[-0.11, 0.82, 0]}>
            <mesh castShadow position={[0, -0.34, 0]}>
              <capsuleGeometry args={[0.085, 0.5, 4, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh castShadow position={[0, -0.62, 0.06]}>
              <boxGeometry args={[0.16, 0.1, 0.28]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          </group>
          <group name="legR" position={[0.11, 0.82, 0]}>
            <mesh castShadow position={[0, -0.34, 0]}>
              <capsuleGeometry args={[0.085, 0.5, 4, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.8} />
            </mesh>
            <mesh castShadow position={[0, -0.62, 0.06]}>
              <boxGeometry args={[0.16, 0.1, 0.28]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          </group>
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
      {/* Chassis / carroçaria */}
      <mesh castShadow position={[0, 0.36 + d.clear * 0.2, 0]}>
        <boxGeometry args={[d.w, d.bodyH, d.len]} />
        <meshStandardMaterial color={color} metalness={0.65} roughness={0.25} />
      </mesh>
      {/* Capô / frente */}
      <mesh castShadow position={[0, 0.34 + d.bodyH * 0.55, d.len / 2 - d.len * 0.14]}>
        <boxGeometry args={[d.w * 0.94, d.bodyH * 0.5, d.len * 0.28]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.28} />
      </mesh>
      {/* Mala / traseira */}
      <mesh castShadow position={[0, 0.34 + d.bodyH * 0.55, -(d.len / 2 - d.len * 0.12)]}>
        <boxGeometry args={[d.w * 0.94, d.bodyH * 0.5, d.len * 0.22]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.28} />
      </mesh>
      {/* Cabine / vidros */}
      <mesh castShadow position={[0, d.cabinY, -d.len * 0.06]}>
        <boxGeometry args={[d.w * 0.86, d.cabinH, d.cabinLen]} />
        <meshStandardMaterial color="#38bdf8" metalness={0.85} roughness={0.08} transparent opacity={0.5} />
      </mesh>
      {/* Tejadilho */}
      <mesh castShadow position={[0, d.cabinY + d.cabinH / 2, -d.len * 0.06]}>
        <boxGeometry args={[d.w * 0.88, 0.07, d.cabinLen * 1.02]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
      </mesh>
      {/* Sinal de táxi */}
      {kind === 'taxi' && (
        <mesh position={[0, d.cabinY + d.cabinH / 2 + 0.14, -d.len * 0.06]}>
          <boxGeometry args={[0.6, 0.2, 0.3]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      )}
      {/* Faróis dianteiros */}
      <mesh position={[-d.w * 0.32, 0.4, d.len / 2 + 0.01]}><boxGeometry args={[0.4, 0.16, 0.05]} /><meshBasicMaterial color="#fef9c3" /></mesh>
      <mesh position={[d.w * 0.32, 0.4, d.len / 2 + 0.01]}><boxGeometry args={[0.4, 0.16, 0.05]} /><meshBasicMaterial color="#fef9c3" /></mesh>
      {/* Faróis traseiros */}
      <mesh position={[-d.w * 0.32, 0.42, -d.len / 2 - 0.01]}><boxGeometry args={[0.36, 0.15, 0.05]} /><meshBasicMaterial color="#ef4444" /></mesh>
      <mesh position={[d.w * 0.32, 0.42, -d.len / 2 - 0.01]}><boxGeometry args={[0.36, 0.15, 0.05]} /><meshBasicMaterial color="#ef4444" /></mesh>
      {/* Rodas + jantes */}
      {[[-wheelX, wheelZ], [wheelX, wheelZ], [-wheelX, -wheelZ], [wheelX, -wheelZ]].map(([wx, wz], wi) => (
        <group key={wi} position={[wx, d.wheel, wz]}>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[d.wheel, d.wheel, 0.24, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.3} roughness={0.7} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[d.wheel * 0.5, d.wheel * 0.5, 0.26, 8]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.15} />
          </mesh>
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
      // Se o jogador conduz este carro, ele segue a posição do player (worldBus)
      if (worldBus.driving && worldBus.drivenCarIndex === i && worldBus.cars[i]) {
        const wc = worldBus.cars[i];
        child.position.set(wc.x, 0.7, wc.z);
        child.rotation.y = wc.rot;
        car.pos = car.axis === 'x' ? wc.x : wc.z;
        car.lane = car.axis === 'x' ? wc.z : wc.x;
        car.stopTimer = 0;
        return;
      }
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
