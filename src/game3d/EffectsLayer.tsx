/**
 * EffectsLayer — efeitos visuais do Blue World.
 *
 * • Táxi que CONDuz até ao lado do jogador quando chamado (para antes da viagem).
 * • Celebrações com partículas brilhantes quando o jogador conclui missões,
 *   bate recordes, ganha dinheiro ou compra algo.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';

const SPARK_COUNT = 64;

function Sparks({ color }: { color: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }, () => ({
        a: Math.random() * Math.PI * 2,
        r: 1.6 + Math.random() * 3.4,
        s: 0.7 + Math.random() * 1.6,
        h: 0.6 + Math.random() * 3.2,
      })),
    []
  );
  const t0 = useRef(0);

  useFrame((_, delta) => {
    t0.current += delta;
    if (!mesh.current) return;
    const t = t0.current;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = seeds[i];
      const rise = ((t * s.s) % 1) * s.h;
      dummy.position.set(
        worldBus.playerX + Math.cos(s.a) * s.r,
        rise + 0.4,
        worldBus.playerZ + Math.sin(s.a) * s.r
      );
      const scale = Math.max(0.02, 0.34 * (1 - rise / s.h));
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SPARK_COUNT]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.9} />
    </instancedMesh>
  );
}

function TaxiPickupCar() {
  useFrame(() => {
    const p = worldBus.taxiPickup;
    if (!p.active) return;
    const dx = p.targetX - p.x;
    const dz = p.targetZ - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3.4) {
      const speed = Math.min(dist, 16 * Math.min(0.05, 1 / 60));
      p.x += (dx / dist) * speed;
      p.z += (dz / dist) * speed;
      const targetRot = Math.atan2(dx, dz);
      let diff = targetRot - p.rot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.rot += diff * 0.12;
      p.arrived = false;
    } else {
      p.arrived = true;
    }
  });

  if (!worldBus.taxiPickup.active) return null;
  const p = worldBus.taxiPickup;
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, p.rot, 0]}>
      <mesh castShadow position={[0, 0.6, 0]}>
        <boxGeometry args={[2, 0.8, 4.2]} />
        <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[0, 1.18, -0.2]}>
        <boxGeometry args={[1.8, 0.6, 2]} />
        <meshStandardMaterial color="#fde68a" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.5, -0.2]}>
        <boxGeometry args={[0.6, 0.18, 0.3]} />
        <meshBasicMaterial color="#fff7c2" toneMapped={false} />
      </mesh>
      {[[-0.96, 1.3], [0.96, 1.3], [-0.96, -1.3], [0.96, -1.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.34, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.34, 0.34, 0.24, 10]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
      ))}
    </group>
  );
}

export function EffectsLayer() {
  useFrame(() => {
    const c = worldBus.celebration;
    if (c.active && performance.now() > c.until) c.active = false;
  });

  return (
    <>
      <TaxiPickupCar />
      {worldBus.celebration.active && <Sparks color={worldBus.celebration.color} />}
    </>
  );
}
