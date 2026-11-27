/**
 * RaceTrackLayer — Autódromo Blue e sistema de corrida.
 *
 * Desenha uma pista oval com linha de partida, pontos de controlo luminosos
 * e um painel gigante.Durante a corrida, verifica se o jogador passa pelos
 * checkpoints pela ordem certa e calcula a posição final/prémio.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  endRace,
  hitRaceCheckpoint,
  RACE_CHECKPOINTS,
  worldBus,
} from './worldBus';
import { markerTexture } from './textures';

const TRACK = { x: 96, z: 96, rx: 22, rz: 14 };
const CHECK_RADIUS = 11;

function RaceMarker() {
  const marker = useRef<THREE.Sprite>(null!);
  const tex = useRef(markerTexture('AUTÓDROMO BLUE · 🏁', '#f43f5e'));
  return (
    <sprite ref={marker} position={[TRACK.x, 14, TRACK.z]} scale={[16, 4, 1]}>
      <spriteMaterial map={tex.current} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

function Checkpoint({ x, z, index }: { x: number; z: number; index: number }) {
  const ring = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const race = worldBus.race;
    const isNext = race.active && race.checkpoint === index;
    if (ring.current) {
      const s = isNext ? 1 + Math.sin(state.clock.elapsedTime * 5) * 0.12 : 0.72;
      ring.current.scale.setScalar(s);
      const mat = ring.current.material as THREE.MeshBasicMaterial;
      mat.color.set(isNext ? '#facc15' : '#64748b');
      mat.opacity = isNext ? 0.92 : 0.4;
    }
  });
  return (
    <mesh ref={ring} position={[x, 0.12, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[2.3, 3.1, 24]} />
      <meshBasicMaterial color="#64748b" transparent opacity={0.4} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function RaceTrackLayer() {
  const started = useRef(false);

  useFrame(() => {
    const race = worldBus.race;
    if (!race.active) {
      started.current = false;
      return;
    }

    // Pontos de controlo pela ordem certa
    if (!worldBus.driving) return;
    const px = worldBus.playerX;
    const pz = worldBus.playerZ;
    const cp = RACE_CHECKPOINTS[race.checkpoint];
    if (cp && Math.hypot(px - cp.x, pz - cp.z) < CHECK_RADIUS) {
      if (hitRaceCheckpoint(race.checkpoint)) {
        if (race.finished) {
          endRace(true);
          if (worldBus.onRaceFinish) worldBus.onRaceFinish(race.position, race.prizeBC);
        }
      }
    }
  });

  return (
    <group>
      {/* Pista oval */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[TRACK.x, 0.05, TRACK.z]} receiveShadow>
        <ringGeometry args={[8, 22, 64]} />
        <meshStandardMaterial color="#1f2937" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[TRACK.x, 0.07, TRACK.z]}>
        <ringGeometry args={[11.5, 12.1, 64]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      {/* Linha de partida / chegada */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[TRACK.x, 0.09, TRACK.z - TRACK.rz]}>
        <planeGeometry args={[10, 1.6]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.8} />
      </mesh>
      {/* Pontos de controlo */}
      {RACE_CHECKPOINTS.map((cp, i) => (
        <Checkpoint key={i} x={cp.x} z={cp.z} index={i} />
      ))}
      <RaceMarker />
    </group>
  );
}
