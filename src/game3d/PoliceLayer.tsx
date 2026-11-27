/**
 * PoliceLayer — perseguição policial do Blue World.
 *
 * Quando um cidadão rouba um carro, a polícia entra em cena e segue-o.
 * A IA aproxima-se pela estrada, as luzes piscam e, se o alcançar,
 * aplica uma multa e apreende o veículo. Se o jogador fugir por tempo
 * suficiente, o nível de procura regressa a zero.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { endChase, worldBus } from './worldBus';

const POLICE_SPEED = 17;
const CATCH_DISTANCE = 3.4;
const ESCAPE_DISTANCE = 105;

function PoliceCar() {
  const blue = useRef<THREE.MeshBasicMaterial>(null!);
  const red = useRef<THREE.MeshBasicMaterial>(null!);
  const beam = useRef<THREE.SpotLight>(null!);

  useFrame(() => {
    const phase = worldBus.police.sirenPhase;
    if (blue.current) blue.current.color.set(phase < 0.5 ? '#3b82f6' : '#1e3a8a');
    if (red.current) red.current.color.set(phase < 0.5 ? '#7f1d1d' : '#ef4444');
    if (beam.current) beam.current.intensity = phase < 0.5 ? 6 : 0;
  });

  return (
    <group>
      {/* Corpo */}
      <mesh castShadow position={[0, 0.52, 0]}>
        <boxGeometry args={[2.0, 0.72, 4.4]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh castShadow position={[0, 1.05, -0.2]}>
        <boxGeometry args={[1.8, 0.66, 2.1]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.06, 0.86]}>
        <boxGeometry args={[1.6, 0.44, 0.06]} />
        <meshStandardMaterial color="#0ea5e9" metalness={0.9} roughness={0.08} transparent opacity={0.6} />
      </mesh>
      {/* Faixas azuis */}
      <mesh position={[-1.01, 0.62, 0]}>
        <boxGeometry args={[0.04, 0.34, 3.6]} />
        <meshStandardMaterial color="#3b82f6" emissive="#1d4ed8" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[1.01, 0.62, 0]}>
        <boxGeometry args={[0.04, 0.34, 3.6]} />
        <meshStandardMaterial color="#3b82f6" emissive="#1d4ed8" emissiveIntensity={0.5} />
      </mesh>
      {/* Sirene */}
      <mesh position={[-0.32, 1.46, -0.2]}>
        <boxGeometry args={[0.42, 0.16, 0.34]} />
        <meshBasicMaterial ref={blue} color="#3b82f6" toneMapped={false} />
      </mesh>
      <mesh position={[0.32, 1.46, -0.2]}>
        <boxGeometry args={[0.42, 0.16, 0.34]} />
        <meshBasicMaterial ref={red} color="#ef4444" toneMapped={false} />
      </mesh>
      <spotLight ref={beam} position={[0, 1.5, -0.2]} angle={0.5} penumbra={0.6} distance={26} color="#93c5fd" />
      {/* Rodas */}
      {[[-0.98, 1.32], [0.98, 1.32], [-0.98, -1.32], [0.98, -1.32]].map(([x, z], i) => (
        <mesh key={i} castShadow position={[x, 0.34, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.34, 0.34, 0.24, 12]} />
          <meshStandardMaterial color="#020617" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

export function PoliceLayer() {
  const group = useRef<THREE.Group>(null!);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const police = worldBus.police;
    if (group.current) group.current.visible = police.active;
    if (!police.active) return;

    police.sirenPhase = (police.sirenPhase + dt * 2.6) % 1;

    const dx = worldBus.playerX - police.x;
    const dz = worldBus.playerZ - police.z;
    const distance = Math.hypot(dx, dz);
    police.distance = distance;
    police.chaseSeconds += dt;

    const targetRot = Math.atan2(dx, dz);
    let diff = targetRot - police.rot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    police.rot += diff * Math.min(1, dt * 3.4);

    const speed = POLICE_SPEED + police.wantedLevel * 1.6;
    if (distance > CATCH_DISTANCE * 0.8) {
      police.x += Math.sin(police.rot) * speed * dt;
      police.z += Math.cos(police.rot) * speed * dt;
    }

    if (group.current) {
      group.current.position.set(police.x, 0, police.z);
      group.current.rotation.y = police.rot;
    }

    // Fuga prolongada — o suspecto escapa.
    if (distance > ESCAPE_DISTANCE && police.chaseSeconds > 14) {
      endChase(false);
      if (worldBus.onFine) worldBus.onFine(0, 'Conseguiste escapar da polícia!');
      return;
    }

    // Apanhado — multa + apreensão do carro + teleporte para a esquadra.
    if (distance < CATCH_DISTANCE && !police.caught) {
      const fine = 1500 * police.wantedLevel;
      police.caught = true;
      if (worldBus.onFine) worldBus.onFine(fine, 'Carro apreendido por roubo. A polícia apanhou-te.');
      worldBus.driving = false;
      worldBus.drivenCarIndex = -1;
      worldBus.teleport = { x: -24, z: -18 };
      endChase(true);
    }
  });

  return (
    <group ref={group} visible={false}>
      <PoliceCar />
    </group>
  );
}
