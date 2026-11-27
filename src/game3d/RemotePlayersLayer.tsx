/**
 * RemotePlayersLayer — outros cidadãos online no mundo 3D.
 *
 * O servidor envia posições a ~8 Hz; interpolamos no useFrame para o
 * movimento parecer suave. Cada cidadão usa o mesmo Character Forge do
 * jogador (rosto, cabelo e corpo determinísticos) e o nome por cima.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { remotePlayersStore } from '../net/remotePlayers';
import type { RemotePlayer } from '../net/socket';
import { CharacterModel, type CharacterMotion } from './CharacterModel';

function makeNameTexture(name: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 48, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 18), 128, 33);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function RemoteAvatar({ player }: { player: RemotePlayer }) {
  const group = useRef<THREE.Group>(null!);
  const target = useRef({ x: player.x, z: player.z, rot: player.rot, mode: player.mode });
  target.current = { x: player.x, z: player.z, rot: player.rot, mode: player.mode };

  const motion = useRef<CharacterMotion>({ moving: false, sprint: false, seated: false });
  const nameTexture = useMemo(() => makeNameTexture(player.name || 'Cidadão'), [player.name]);

  useEffect(() => () => nameTexture.dispose(), [nameTexture]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.1);
    const t = target.current;
    const beforeX = g.position.x;
    const beforeZ = g.position.z;
    g.position.x = THREE.MathUtils.lerp(g.position.x, t.x, Math.min(1, dt * 12));
    g.position.z = THREE.MathUtils.lerp(g.position.z, t.z, Math.min(1, dt * 12));
    // Interpola o ângulo pelo caminho mais curto
    let diff = t.rot - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * Math.min(1, dt * 10);

    const travelled = Math.hypot(g.position.x - beforeX, g.position.z - beforeZ);
    const mode = String(t.mode || 'walk');
    motion.current.seated = mode === 'sit';
    motion.current.sprint = mode === 'run';
    motion.current.moving = !motion.current.seated && mode !== 'driving' && travelled > 0.0008;
  });

  return (
    <group ref={group} position={[player.x, 0.8, player.z]} rotation={[0, player.rot, 0]}>
      {/* Nome flutuante */}
      <sprite position={[0, 1.35, 0]} scale={[1.8, 0.45, 1]}>
        <spriteMaterial map={nameTexture} transparent depthWrite={false} toneMapped={false} />
      </sprite>

      <CharacterModel
        seed={player.id}
        name={player.name}
        motionRef={motion}
        scale={0.56}
      />

      {/* Marcador de presença */}
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshBasicMaterial color="#34d399" toneMapped={false} />
      </mesh>
    </group>
  );
}

export function RemotePlayersLayer() {
  const [players, setPlayers] = useState<RemotePlayer[]>([]);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (!alive) return;
      setPlayers(remotePlayersStore.getAll());
    };
    refresh();
    const unsubscribe = remotePlayersStore.subscribe(refresh);
    // Limpa jogadores que deixaram de enviar posição.
    const timer = setInterval(refresh, 1200);
    return () => {
      alive = false;
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  return (
    <group name="remote-players">
      {players.map((player) => (
        <RemoteAvatar key={player.id} player={player} />
      ))}
    </group>
  );
}
