/**
 * AutoAgents — agentes autónomos que vivem nas cidades.
 *
 * São cidadãos virtuais que andam, respondem quando falas, vendem produtos
 * e concorrem à presidência. Dão vida às cidades e criam economia em fluxo
 * constante, mesmo quando não há jogadores online.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus, type NearbyNpc } from './worldBus';
import { bubbleTexture, markerTexture } from './textures';
import { CITY_WORLD_POSITIONS } from './cityPositions';

type Agent = {
  id: string;
  name: string;
  role: string;
  color: string;
  x: number;
  z: number;
  tx: number;
  tz: number;
  speed: number;
  greeting: string;
  sells: string;
  approval: number;
};

const NAMES = ['Ana Blue', 'Tomás Blue', 'Lia Blue', 'Miguel Blue', 'Sofia Blue', 'Rui Blue', 'Inês Blue', 'Nuno Blue'];
const ROLES = ['Comerciante', 'Vendedor', 'Candidato', 'Engenheiro', 'Taxista', 'Estudante'];
const GOODS = ['pão', 'café', 'peixe', 'roupa', 'carros', 'terrenos'];

function makeAgents(): Agent[] {
  const out: Agent[] = [];
  CITY_WORLD_POSITIONS.forEach((city, ci) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + ci;
      const r = 18 + i * 8;
      out.push({
        id: `agent-${ci}-${i}`,
        name: NAMES[(ci * 4 + i) % NAMES.length],
        role: ROLES[(ci + i) % ROLES.length],
        color: ['#f472b6', '#38bdf8', '#a3e635', '#c084fc'][i],
        x: city.x + Math.cos(a) * r,
        z: city.z + Math.sin(a) * r,
        tx: city.x + Math.cos(a + 1.4) * r,
        tz: city.z + Math.sin(a + 1.4) * r,
        speed: 3 + (i % 3),
        greeting: i % 3 === 0 ? 'Vou concorrer à presidência — conta com o meu voto!' : `Vendo ${GOODS[(ci + i) % GOODS.length]} a preço justo.`,
        sells: GOODS[(ci + i) % GOODS.length],
        approval: 30 + ((ci * 17 + i * 11) % 60),
      });
    }
  });
  return out;
}

function AgentBody({ agent }: { agent: Agent }) {
  const bubble = useMemo(() => bubbleTexture(agent.name, agent.role, agent.color), [agent.name, agent.role, agent.color]);
  const marker = useMemo(() => markerTexture(agent.sells, agent.color), [agent.sells, agent.color]);
  return (
    <group>
      <sprite position={[0, 2.5, 0]} scale={[3, 1.1, 1]}>
        <spriteMaterial map={bubble} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite position={[0, 3.4, 0]} scale={[2.6, 0.7, 1]}>
        <spriteMaterial map={marker} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <mesh castShadow position={[0, 0.9, 0]}>
        <capsuleGeometry args={[0.32, 1.1, 6, 10]} />
        <meshStandardMaterial color={agent.color} roughness={0.65} />
      </mesh>
      <mesh castShadow position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial color="#e0ac69" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.0, -0.02]}>
        <sphereGeometry args={[0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
    </group>
  );
}

export function AutoAgents() {
  const agents = useMemo(makeAgents, []);
  const group = useRef<THREE.Group>(null!);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    let nearest: NearbyNpc | null = null;
    let nearestDist = 9;

    agents.forEach((agent, i) => {
      const dx = agent.tx - agent.x;
      const dz = agent.tz - agent.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1) {
        const city = CITY_WORLD_POSITIONS[Math.floor(i / 4)];
        const a = Math.random() * Math.PI * 2;
        const r = 12 + Math.random() * 30;
        agent.tx = city.x + Math.cos(a) * r;
        agent.tz = city.z + Math.sin(a) * r;
      } else {
        agent.x += (dx / dist) * agent.speed * dt;
        agent.z += (dz / dist) * agent.speed * dt;
      }

      const child = group.current?.children[i];
      if (child) {
        child.position.set(agent.x, 0, agent.z);
        child.rotation.y = Math.atan2(dx, dz);
      }

      if (!worldBus.interior.inside) {
        const d = Math.hypot(agent.x - worldBus.playerX, agent.z - worldBus.playerZ);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = {
            id: agent.id,
            name: agent.name,
            profession: `${agent.role} • ${agent.sells}`,
            greeting: agent.greeting,
            x: agent.x,
            z: agent.z,
            dist: d,
            greeted: false,
            color: agent.color,
          };
        }
      }
    });

    if (nearest) worldBus.nearbyNpc = nearest as NearbyNpc;
  });

  return (
    <group ref={group}>
      {agents.map((a) => (
        <group key={a.id}>
          <AgentBody agent={a} />
        </group>
      ))}
    </group>
  );
}
