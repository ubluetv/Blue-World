/**
 * ProfessionVisuals — Elementos 3D das profissões.
 *  • Passageiro a fazer sinal (bandeira ✋) junto ao carro
 *  • Barraca de rua montada pelo comerciante
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { bubbleTexture } from './textures';

export function ProfessionVisuals() {
  const hailer = useRef<THREE.Group>(null!);
  const hailerSign = useRef<THREE.Sprite>(null!);
  const stall = useRef<THREE.Group>(null!);
  const stallSign = useRef<THREE.Sprite>(null!);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = worldBus.profession;

    // ——— Passageiro a fazer sinal ———
    if (hailer.current) {
      const h = p.hailing;
      if (h) {
        hailer.current.visible = true;
        hailer.current.position.set(h.x, 0, h.z);
        // aceno
        hailer.current.rotation.y = Math.atan2(worldBus.playerX - h.x, worldBus.playerZ - h.z);
        hailer.current.children.forEach((c: any) => {
          if (c.userData?.arm) c.rotation.x = Math.sin(t * 8) * 0.9 - 1.2;
        });
        if (hailerSign.current) {
          hailerSign.current.material.map = bubbleTexture('✋', 'Preciso de uma boleia!', '#facc15');
          hailerSign.current.material.needsUpdate = true;
          hailerSign.current.visible = true;
          hailerSign.current.position.y = 2.6 + Math.sin(t * 2.4) * 0.12;
        }
      } else {
        hailer.current.visible = false;
      }
    }

    // ——— Barraca de rua ———
    if (stall.current) {
      const s = p.stall;
      if (s) {
        stall.current.visible = true;
        stall.current.position.set(s.x, 0, s.z);
        if (stallSign.current) {
          stallSign.current.material.map = bubbleTexture(
            `🛒 ${s.product}`,
            `${s.sold} vendas • ${s.earnings} BC`,
            '#e879f9'
          );
          stallSign.current.material.needsUpdate = true;
          stallSign.current.visible = true;
          stallSign.current.position.y = 3.1 + Math.sin(t * 2) * 0.1;
        }
      } else {
        stall.current.visible = false;
      }
    }
  });

  return (
    <group name="profession-visuals">
      {/* Passageiro a fazer sinal */}
      <group ref={hailer} visible={false}>
        <mesh castShadow position={[0, 0.9, 0]}>
          <capsuleGeometry args={[0.28, 0.7, 6, 12]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0, 1.62, 0]}>
          <sphereGeometry args={[0.22, 14, 10]} />
          <meshStandardMaterial color="#e0ac69" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.72, -0.01]} scale={[1, 0.62, 1]}>
          <sphereGeometry args={[0.23, 12, 8]} />
          <meshStandardMaterial color="#3f2d23" roughness={0.9} />
        </mesh>
        {/* braço a acenar */}
        <mesh userData={{ arm: true }} castShadow position={[0.34, 1.28, 0]} rotation={[0, 0, 0.2]}>
          <capsuleGeometry args={[0.075, 0.55, 4, 8]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.6} />
        </mesh>
        <mesh castShadow position={[-0.15, 0.42, 0]}>
          <capsuleGeometry args={[0.09, 0.6, 4, 8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        <mesh castShadow position={[0.15, 0.42, 0]}>
          <capsuleGeometry args={[0.09, 0.6, 4, 8]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
        <sprite ref={hailerSign} position={[0, 2.6, 0]} scale={[3.6, 1.35, 1]} visible={false}>
          <spriteMaterial map={bubbleTexture('✋', 'Preciso de uma boleia!', '#facc15')} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      </group>

      {/* Barraca de rua */}
      <group ref={stall} visible={false}>
        {/* toldo */}
        <mesh castShadow position={[0, 2.5, 0]}>
          <boxGeometry args={[4, 0.24, 2.4]} />
          <meshStandardMaterial color="#db2777" roughness={0.7} />
        </mesh>
        {/* pernas */}
        {[[-1.8, -1.1], [1.8, -1.1], [-1.8, 1.1], [1.8, 1.1]].map(([px, pz], i) => (
          <mesh key={i} castShadow position={[px, 1.25, pz]}>
            <cylinderGeometry args={[0.07, 0.07, 2.5, 6]} />
            <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
        {/* balcão */}
        <mesh castShadow position={[0, 1.05, 0]}>
          <boxGeometry args={[4, 0.9, 1.4]} />
          <meshStandardMaterial color="#8b5e3c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.52, 0]}>
          <boxGeometry args={[4.1, 0.08, 1.5]} />
          <meshStandardMaterial color="#a16207" roughness={0.7} />
        </mesh>
        {/* mercadoria */}
        {[[-1.2, 0], [-0.4, 0.1], [0.4, -0.1], [1.2, 0.05]].map(([ox, oz], i) => (
          <mesh key={i} castShadow position={[ox, 1.72, oz]}>
            <boxGeometry args={[0.55, 0.4, 0.55]} />
            <meshStandardMaterial color={['#22c55e', '#f59e0b', '#38bdf8', '#ef4444'][i % 4]} roughness={0.6} />
          </mesh>
        ))}
        <sprite ref={stallSign} position={[0, 3.1, 0]} scale={[4, 1.5, 1]} visible={false}>
          <spriteMaterial map={bubbleTexture('🛒 Produtos Blue', '0 vendas • 0 BC', '#e879f9')} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
}
