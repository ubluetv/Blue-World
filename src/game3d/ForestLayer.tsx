/**
 * ForestLayer — O MATO: a zona rural onde o jogador acorda.
 *
 * Fica a sul da cidade (z > 150). Tem o trilho de terra que leva ao
 * Portão de Blue City, o acampamento inicial, o pomar, o poço e o santuário.
 * As árvores usam instancing para manter o FPS alto.
 */
import { useEffect, useMemo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { FOREST_PATH, FOREST_START_Z, FOREST_END_Z, PLAYER_SPAWN } from './worldMap';
import { clearColliders, setColliders, type CircleCollider } from './collisionWorld';

// ---------- Terreno ----------
function Ground() {
  const patches = useMemo(() => {
    const list: { x: number; z: number; r: number; color: string }[] = [];
    const greens = ['#3f6212', '#4d7c0f', '#365314', '#4a7a1a'];
    for (let i = 0; i < 26; i++) {
      const x = (Math.random() - 0.5) * 300;
      const z = FOREST_START_Z + Math.random() * (FOREST_END_Z - FOREST_START_Z);
      list.push({ x, z, r: 14 + Math.random() * 26, color: greens[i % greens.length] });
    }
    return list;
  }, []);

  return (
    <group>
      {/* O chão base é o terreno global de CityWorld; aqui só as manchas de relva */}
      {patches.map((p, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, -0.08, p.z]} receiveShadow>
          <circleGeometry args={[p.r, 16]} />
          <meshStandardMaterial color={p.color} roughness={0.96} transparent opacity={0.85} />
        </mesh>
      ))}

      {/* Trilho de terra do mato até à cidade */}
      {FOREST_PATH.slice(0, -1).map((p, i) => {
        const next = FOREST_PATH[i + 1];
        const dx = next.x - p.x;
        const dz = next.z - p.z;
        const len = Math.hypot(dx, dz);
        const ang = Math.atan2(dx, dz);
        const midX = (p.x + next.x) / 2;
        const midZ = (p.z + next.z) / 2;
        return (
          <mesh
            key={`path-${i}`}
            rotation={[-Math.PI / 2, 0, -ang]}
            position={[midX, 0.015, midZ]}
            receiveShadow
          >
            <planeGeometry args={[6.5, len]} />
            <meshStandardMaterial color="#8b7355" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}

// ---------- Vegetação instanciada ----------
function ForestFoliage() {
  const trees = useMemo(() => {
    const list: { x: number; z: number; s: number; rot: number; kind: 'pine' | 'round' }[] = [];
    for (let i = 0; i < 220; i++) {
      const x = (Math.random() - 0.5) * 340;
      const z = FOREST_START_Z - 20 + Math.random() * (FOREST_END_Z - FOREST_START_Z + 40);
      // não plantar em cima do trilho
      let onPath = false;
      for (const p of FOREST_PATH) {
        if (Math.hypot(p.x - x, p.z - z) < 11) { onPath = true; break; }
      }
      if (onPath) continue;
      list.push({ x, z, s: 0.75 + Math.random() * 0.85, rot: Math.random() * Math.PI * 2, kind: Math.random() > 0.45 ? 'pine' : 'round' });
    }
    return list;
  }, []);

  const bushes = useMemo(() => {
    const list: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 160; i++) {
      list.push({
        x: (Math.random() - 0.5) * 320,
        z: FOREST_START_Z - 10 + Math.random() * (FOREST_END_Z - FOREST_START_Z + 30),
        s: 0.6 + Math.random() * 0.9,
      });
    }
    return list;
  }, []);

  const rocks = useMemo(() => {
    const list: { x: number; z: number; s: number; rot: number }[] = [];
    for (let i = 0; i < 45; i++) {
      list.push({
        x: (Math.random() - 0.5) * 300,
        z: FOREST_START_Z - 10 + Math.random() * (FOREST_END_Z - FOREST_START_Z + 20),
        s: 0.5 + Math.random() * 1.5,
        rot: Math.random() * Math.PI,
      });
    }
    return list;
  }, []);

  const pines = trees.filter((t) => t.kind === 'pine');
  const rounds = trees.filter((t) => t.kind === 'round');

  // Troncos e pedras são sólidos — as posições são as mesmas do render.
  useEffect(() => {
    const circles: CircleCollider[] = [];
    for (const t of trees) circles.push({ x: t.x, z: t.z, r: Math.max(0.55, 0.58 * t.s) });
    for (const r of rocks) circles.push({ x: r.x, z: r.z, r: Math.max(0.45, 0.85 * r.s) });
    setColliders('forest-foliage', { circles });
    return () => clearColliders('forest-foliage');
  }, [trees, rocks]);

  return (
    <group>
      {/* Troncos */}
      <Instances limit={260} range={trees.length} castShadow receiveShadow frustumCulled={false}>
        <cylinderGeometry args={[0.22, 0.34, 4, 6]} />
        <meshStandardMaterial color="#5b4026" roughness={0.95} />
        {trees.map((t, i) => (
          <Instance key={i} position={[t.x, 2 * t.s, t.z]} scale={[t.s, t.s, t.s]} rotation={[0, t.rot, 0]} />
        ))}
      </Instances>

      {/* Copas de pinheiro */}
      <Instances limit={260} range={pines.length} castShadow frustumCulled={false}>
        <coneGeometry args={[1.9, 5.2, 7]} />
        <meshStandardMaterial color="#1d3f14" roughness={0.92} />
        {pines.map((t, i) => (
          <Instance key={i} position={[t.x, (4.2 + 1.6) * t.s, t.z]} scale={[t.s, t.s, t.s]} rotation={[0, t.rot, 0]} />
        ))}
      </Instances>

      {/* Copas arredondadas */}
      <Instances limit={260} range={rounds.length} castShadow frustumCulled={false}>
        <sphereGeometry args={[2.1, 8, 6]} />
        <meshStandardMaterial color="#3f6b1f" roughness={0.93} />
        {rounds.map((t, i) => (
          <Instance key={i} position={[t.x, (4.4 + 0.9) * t.s, t.z]} scale={[t.s, t.s * 0.85, t.s]} rotation={[0, t.rot, 0]} />
        ))}
      </Instances>

      {/* Arbustos */}
      <Instances limit={200} range={bushes.length} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.8, 7, 5]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.95} />
        {bushes.map((b, i) => (
          <Instance key={i} position={[b.x, 0.45 * b.s, b.z]} scale={[b.s, b.s * 0.7, b.s]} />
        ))}
      </Instances>

      {/* Pedras */}
      <Instances limit={60} range={rocks.length} castShadow receiveShadow frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#78716c" roughness={1} flatShading />
        {rocks.map((r, i) => (
          <Instance key={i} position={[r.x, 0.35 * r.s, r.z]} scale={[r.s, r.s * 0.7, r.s]} rotation={[r.rot, r.rot * 2, 0]} />
        ))}
      </Instances>
    </group>
  );
}

// ---------- Pontos de interesse ----------
function Signpost({ x, z, text, rot = 0 }: { x: number; z: number; text: string; rot?: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      <mesh castShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.1, 0.13, 2.2, 6]} />
        <meshStandardMaterial color="#6b4f2a" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0, 1.95, 0.06]} rotation={[0, 0, 0]}>
        <boxGeometry args={[2.3, 0.55, 0.12]} />
        <meshStandardMaterial color="#a16207" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.95, 0.13]}>
        <planeGeometry args={[2.15, 0.44]} />
        <meshBasicMaterial color="#fef3c7" />
      </mesh>
      {/* texto do sign como placas coloridas por segurar (sem textura dinâmica) */}
      <mesh position={[0, 1.95, 0.135]}>
        <planeGeometry args={[1.5, 0.2]} />
        <meshBasicMaterial color="#78350f" />
      </mesh>
    </group>
  );
}

function Camp() {
  const { x, z } = PLAYER_SPAWN;
  return (
    <group position={[x + 6, 0, z - 4]}>
      {/* Tenda */}
      <mesh castShadow position={[0, 1.1, 0]} rotation={[0, 0.4, 0]}>
        <coneGeometry args={[1.9, 2.2, 4]} />
        <meshStandardMaterial color="#c2410c" roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]} rotation={[0, 0.4 + Math.PI / 4, 0]}>
        <coneGeometry args={[1.9, 2.2, 4]} />
        <meshStandardMaterial color="#9a3412" roughness={0.85} side={THREE.BackSide} />
      </mesh>
      {/* Fogueira */}
      <group position={[3.4, 0, 2.6]}>
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.1, 12]} />
          <meshStandardMaterial color="#44403c" roughness={1} />
        </mesh>
        {[[-0.3, 0.3], [0.3, 0.25], [0, -0.25]].map(([lx, lz], i) => (
          <mesh key={i} castShadow position={[lx, 0.25, lz]} rotation={[0.5, i * 1.2, 0.4]}>
            <cylinderGeometry args={[0.09, 0.11, 1.1, 5]} />
            <meshStandardMaterial color="#78350f" roughness={0.95} />
          </mesh>
        ))}
        <mesh position={[0, 0.55, 0]}>
          <coneGeometry args={[0.38, 0.85, 6]} />
          <meshBasicMaterial color="#fb923c" transparent opacity={0.85} />
        </mesh>
        <pointLight position={[0, 0.9, 0]} intensity={4} distance={9} color="#fb923c" />
      </group>
      {/* Barril */}
      <mesh castShadow position={[-2.6, 0.55, 1.8]}>
        <cylinderGeometry args={[0.45, 0.45, 1.1, 10]} />
        <meshStandardMaterial color="#92400e" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Well() {
  return (
    <group position={[-34, 0, 214]}>
      <mesh castShadow position={[0, 0.5, 0]}>
        <cylinderGeometry args={[1.3, 1.4, 1, 12]} />
        <meshStandardMaterial color="#6b7280" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 12]} />
        <meshStandardMaterial color="#0e7490" roughness={0.15} metalness={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} castShadow position={[s * 1.15, 1.6, 0]}>
          <cylinderGeometry args={[0.1, 0.1, 2.2, 6]} />
          <meshStandardMaterial color="#78350f" roughness={0.92} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 2.7, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.09, 0.09, 2.6, 8]} />
        <meshStandardMaterial color="#5b4026" roughness={0.9} />
      </mesh>
    </group>
  );
}

function Orchard() {
  const rows = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        out.push({ x: 38 + c * 6, z: 196 + r * 6 });
      }
    }
    return out;
  }, []);
  return (
    <group>
      {rows.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh castShadow position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.22, 0.3, 2.2, 6]} />
            <meshStandardMaterial color="#5b4026" roughness={0.95} />
          </mesh>
          <mesh castShadow position={[0, 2.6, 0]}>
            <sphereGeometry args={[1.5, 8, 6]} />
            <meshStandardMaterial color="#3f6b1f" roughness={0.92} />
          </mesh>
          {[[0.7, 0.3], [-0.6, -0.4], [0.1, -0.8]].map(([ax, az], j) => (
            <mesh key={j} position={[ax, 2.8, az]}>
              <sphereGeometry args={[0.24, 6, 5]} />
              <meshStandardMaterial color="#ef4444" roughness={0.6} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Shrine() {
  return (
    <group position={[-22, 0, 168]}>
      <mesh castShadow position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[3, 8]} />
        <meshStandardMaterial color="#57534e" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[0, 1.6, 0]}>
        <boxGeometry args={[1.1, 2.6, 1.1]} />
        <meshStandardMaterial color="#a16207" roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0, 3.1, 0]}>
        <boxGeometry args={[1.7, 0.35, 1.7]} />
        <meshStandardMaterial color="#78350f" roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.5, 0]}>
        <sphereGeometry args={[0.4, 10, 8]} />
        <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.7} roughness={0.3} metalness={0.6} />
      </mesh>
      <pointLight position={[0, 3.5, 0]} intensity={6} distance={16} color="#fde68a" />
    </group>
  );
}

/** Muro/cerca que separa o mato da cidade */
function BoundaryFence() {
  const posts = useMemo(() => {
    const out: number[] = [];
    for (let x = -150; x <= 150; x += 9) out.push(x);
    return out;
  }, []);
  return (
    <group position={[0, 0, FOREST_START_Z - 22]}>
      {posts.map((x) => (
        <mesh key={x} castShadow position={[x, 0.9, 0]}>
          <boxGeometry args={[0.3, 1.8, 0.3]} />
          <meshStandardMaterial color="#57534e" roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[310, 0.16, 0.14]} />
        <meshStandardMaterial color="#78716c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[310, 0.14, 0.12]} />
        <meshStandardMaterial color="#78716c" roughness={0.95} />
      </mesh>
    </group>
  );
}

export function ForestLayer() {
  // POIs fixos do mato: tenda, fogueira, barril, poço, santuário, pomar e placas.
  useEffect(() => {
    const { x, z } = PLAYER_SPAWN;
    const circles: CircleCollider[] = [
      { x: x + 6, z: z - 4, r: 2.3 }, // tenda
      { x: x + 9.4, z: z - 1.4, r: 1.2 }, // fogueira
      { x: x + 3.4, z: z - 2.2, r: 0.75 }, // barril
      { x: -34, z: 214, r: 1.75 }, // poço
      { x: -22, z: 168, r: 1.25 }, // santuário
      { x: 4.5, z: z - 3, r: 0.4 }, // placa BLUE CITY
      { x: -5, z: 196, r: 0.4 }, // placa MERCADO
    ];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        circles.push({ x: 38 + c * 6, z: 196 + r * 6, r: 1.05 });
      }
    }
    setColliders('forest-props', { circles });
    return () => clearColliders('forest-props');
  }, []);

  return (
    <group name="forest">
      <Ground />
      <ForestFoliage />
      <BoundaryFence />
      <Camp />
      <Well />
      <Orchard />
      <Shrine />
      <Signpost x={4.5} z={PLAYER_SPAWN.z - 3} rot={0.2} text="BLUE CITY" />
      <Signpost x={-5} z={196} rot={-0.4} text="MERCADO" />
    </group>
  );
}
