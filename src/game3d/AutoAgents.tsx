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
import { NpcAvatar, npcVariantFor } from './NpcAvatar';

type Agent = {
  id: string;
  name: string;
  role: string;
  color: string;
  skin: string;
  hair: string;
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
const SKINS = ['#f1c8a5', '#e8beac', '#c68642', '#d99a5b', '#8d5524', '#e0ac69'];
const HAIRS = ['#1f2937', '#3f2d23', '#111827', '#8d5524', '#a16207', '#0f172a'];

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
        skin: SKINS[(ci * 4 + i) % SKINS.length],
        hair: HAIRS[(ci * 3 + i) % HAIRS.length],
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

function AgentBody({ agent, phase }: { agent: Agent; phase: number }) {
  const bubble = useMemo(() => bubbleTexture(agent.name, agent.role, agent.color), [agent.name, agent.role, agent.color]);
  const marker = useMemo(() => markerTexture(agent.sells, agent.color), [agent.sells, agent.color]);
  return (
    <group>
      <sprite position={[0, 2.12, 0]} scale={[3, 1.1, 1]}>
        <spriteMaterial map={bubble} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite position={[0, 2.92, 0]} scale={[2.6, 0.7, 1]}>
        <spriteMaterial map={marker} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      <NpcAvatar
        seed={agent.id}
        skin={agent.skin}
        hair={agent.hair}
        shirt={agent.color}
        variant={npcVariantFor(agent.role)}
        phase={phase}
        scale={0.98}
      />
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
      const talking = worldBus.conversation.open && worldBus.conversation.npcId === agent.id;
      const dx = agent.tx - agent.x;
      const dz = agent.tz - agent.z;
      const dist = Math.hypot(dx, dz);
      if (talking) {
        // Fica parado a olhar para o jogador enquanto falam.
      } else if (dist < 1) {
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
      const dPlayer = Math.hypot(agent.x - worldBus.playerX, agent.z - worldBus.playerZ);
      if (child) {
        child.position.set(agent.x, 0, agent.z);
        child.rotation.y = talking
          ? Math.atan2(worldBus.playerX - agent.x, worldBus.playerZ - agent.z)
          : Math.atan2(dx, dz);
        // Cidades distantes ficam fora do frustum: poupa GPU.
        child.visible = dPlayer < 190;
      }

      if (!worldBus.interior.inside) {
        if (dPlayer < nearestDist) {
          nearestDist = dPlayer;
          nearest = {
            id: agent.id,
            name: agent.name,
            profession: `${agent.role} • ${agent.sells}`,
            greeting: agent.greeting,
            x: agent.x,
            z: agent.z,
            dist: dPlayer,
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
      {agents.map((a, i) => (
        <group key={a.id}>
          <AgentBody agent={a} phase={i * 1.73} />
        </group>
      ))}
    </group>
  );
}
