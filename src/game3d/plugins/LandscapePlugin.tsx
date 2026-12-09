/**
 * LandscapePlugin — Reforça a paisagem e os objetos do Blue World.
 *
 * Adiciona mobiliário urbano (bancos, hidrantes, caixotes, postes, floreiras),
 * vegetação de rua (flores, ervas), pássaros em bandos e luzes de rua
 * que acendem ao anoitecer. Tudo instanciado para manter o FPS.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { useGame } from '../../context/GameContext';
import { CITY_LIMIT } from '../worldMap';
import { getDayCycle } from '../dayCycle';
import { clearColliders, setColliders, type CircleCollider } from '../collisionWorld';

// ——— Mobiliário urbano ———
function StreetFurniture({ night }: { night: number }) {
  const items = useMemo(() => {
    const benches: { x: number; z: number; r: number }[] = [];
    const hydrants: { x: number; z: number }[] = [];
    const bins: { x: number; z: number }[] = [];
    const planters: { x: number; z: number }[] = [];
    const flowers: { x: number; z: number; c: string }[] = [];
    const lamps: { x: number; z: number }[] = [];

    const flowerColors = ['#f472b6', '#fbbf24', '#a78bfa', '#f87171', '#fcd34d'];

    // ao longo das avenidas principais
    for (const road of [-42, 42, -160, 160, -300, 300]) {
      for (let i = -8; i <= 8; i++) {
        const p = i * 40;
        if (Math.abs(p) > CITY_LIMIT) continue;
        // bancos alternados
        if (i % 2 === 0) benches.push({ x: road + 11, z: p, r: Math.PI / 2 });
        // caixotes
        if (i % 3 === 0) bins.push({ x: road - 11, z: p + 12 });
        // floreiras nos cruzamentos
        if (i % 4 === 1) planters.push({ x: road + 11, z: p + 22 });
        // postes de luz
        lamps.push({ x: road + 9, z: p - 18 });
      }
      for (let i = -8; i <= 8; i++) {
        const p = i * 40;
        if (Math.abs(p) > CITY_LIMIT) continue;
        if (i % 3 === 1) hydrants.push({ x: road - 11, z: p + 8 });
        lamps.push({ x: p + 18, z: road + 9 });
      }
    }

    // flores e ervas aleatórias nos passeios
    for (let i = 0; i < 420; i++) {
      const x = (Math.random() - 0.5) * 700;
      const z = (Math.random() - 0.5) * 700;
      const d = Math.hypot(x, z);
      if (d < 20 || d > CITY_LIMIT) continue;
      flowers.push({ x, z, c: flowerColors[i % flowerColors.length] });
    }

    return { benches, hydrants, bins, planters, flowers, lamps };
  }, []);

  // Bancos, caixotes, floreiras e postes são sólidos (mesmas posições do render).
  useEffect(() => {
    const circles: CircleCollider[] = [];
    for (const b of items.benches) {
      // banco tem 3 m: dois círculos ao longo do comprimento
      const ox = Math.cos(b.r) * 0.8;
      const oz = -Math.sin(b.r) * 0.8;
      circles.push({ x: b.x + ox, z: b.z + oz, r: 0.62 });
      circles.push({ x: b.x - ox, z: b.z - oz, r: 0.62 });
    }
    for (const h of items.hydrants) circles.push({ x: h.x, z: h.z, r: 0.4 });
    for (const b of items.bins) circles.push({ x: b.x, z: b.z, r: 0.68 });
    for (const p of items.planters) circles.push({ x: p.x, z: p.z, r: 1.05 });
    for (const l of items.lamps) circles.push({ x: l.x, z: l.z, r: 0.34 });
    setColliders('street-furniture', { circles });
    return () => clearColliders('street-furniture');
  }, [items]);

  return (
    <group>
      {/* Bancos */}
      <Instances limit={220} range={items.benches.length} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[3, 0.16, 1.1]} />
        <meshStandardMaterial color="#7c2d12" roughness={0.75} />
        {items.benches.map((b, i) => (
          <Instance key={i} position={[b.x, 0.55, b.z]} rotation={[0, b.r, 0]} />
        ))}
      </Instances>
      <Instances limit={220} range={items.benches.length} castShadow frustumCulled={false}>
        <boxGeometry args={[3, 0.8, 0.14]} />
        <meshStandardMaterial color="#7c2d12" roughness={0.75} />
        {items.benches.map((b, i) => (
          <Instance key={i} position={[b.x + (b.r === Math.PI / 2 ? 0.5 : 0), 0.9, b.z + (b.r === Math.PI / 2 ? 0 : 0.5)]} rotation={[0, b.r, 0]} />
        ))}
      </Instances>

      {/* Hidrantes */}
      <Instances limit={120} range={items.hydrants.length} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.26, 0.3, 1.1, 8]} />
        <meshStandardMaterial color="#dc2626" roughness={0.55} metalness={0.3} />
        {items.hydrants.map((h, i) => (
          <Instance key={i} position={[h.x, 0.55, h.z]} />
        ))}
      </Instances>

      {/* Caixotes do lixo */}
      <Instances limit={160} range={items.bins.length} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.55, 0.48, 1.2, 10]} />
        <meshStandardMaterial color="#166534" roughness={0.7} metalness={0.35} />
        {items.bins.map((b, i) => (
          <Instance key={i} position={[b.x, 0.6, b.z]} />
        ))}
      </Instances>

      {/* Floreiras */}
      <Instances limit={120} range={items.planters.length} castShadow frustumCulled={false}>
        <boxGeometry args={[1.5, 0.8, 1.5]} />
        <meshStandardMaterial color="#a16207" roughness={0.85} />
        {items.planters.map((p, i) => (
          <Instance key={i} position={[p.x, 0.4, p.z]} />
        ))}
      </Instances>
      <Instances limit={120} range={items.planters.length} castShadow frustumCulled={false}>
        <coneGeometry args={[1.1, 2.4, 7]} />
        <meshStandardMaterial color="#15803d" roughness={0.85} />
        {items.planters.map((p, i) => (
          <Instance key={i} position={[p.x, 1.9, p.z]} />
        ))}
      </Instances>

      {/* Flores */}
      <Instances limit={460} range={items.flowers.length} frustumCulled={false}>
        <sphereGeometry args={[0.22, 6, 5]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
        {items.flowers.map((f, i) => (
          <Instance key={i} position={[f.x, 0.22, f.z]} scale={1} color={f.c} />
        ))}
      </Instances>

      {/* Postes de rua (acendem à noite) */}
      <Instances limit={340} range={items.lamps.length} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.11, 0.16, 8, 6]} />
        <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.45} />
        {items.lamps.map((l, i) => (
          <Instance key={i} position={[l.x, 4, l.z]} />
        ))}
      </Instances>
      <Instances limit={340} range={items.lamps.length} frustumCulled={false}>
        <sphereGeometry args={[0.42, 8, 6]} />
        <meshBasicMaterial color={new THREE.Color('#94a3b8').lerp(new THREE.Color('#fde68a'), Math.min(1, night * 1.35))} />
        {items.lamps.map((l, i) => (
          <Instance key={i} position={[l.x, 8.1, l.z]} />
        ))}
      </Instances>
    </group>
  );
}

// ——— Pássaros em bandos ———
function BirdFlock() {
  const group = useRef<THREE.Group>(null!);
  const birds = useMemo(() => {
    const list: { x: number; y: number; z: number; phase: number; r: number; speed: number }[] = [];
    for (let i = 0; i < 26; i++) {
      list.push({
        x: (Math.random() - 0.5) * 600,
        y: 45 + Math.random() * 70,
        z: (Math.random() - 0.5) * 600,
        phase: Math.random() * Math.PI * 2,
        r: 30 + Math.random() * 50,
        speed: 0.25 + Math.random() * 0.35,
      });
    }
    return list;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (!g) return;
    g.children.forEach((child, i) => {
      const b = birds[i];
      if (!b) return;
      const a = t * b.speed + b.phase;
      child.position.set(b.x + Math.cos(a) * b.r, b.y + Math.sin(a * 2.3) * 4, b.z + Math.sin(a) * b.r);
      child.rotation.y = -a + Math.PI / 2;
      // asas a bater
      const flap = Math.sin(t * 9 + b.phase) * 0.6;
      child.children.forEach((w: any) => { if (w) w.rotation.z = flap; });
    });
  });

  return (
    <group ref={group}>
      {birds.map((_, i) => (
        <group key={i}>
          <mesh position={[-0.4, 0, 0]}>
            <boxGeometry args={[0.9, 0.06, 0.28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
          <mesh position={[0.4, 0, 0]}>
            <boxGeometry args={[0.9, 0.06, 0.28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, 0.25]}>
            <boxGeometry args={[0.14, 0.14, 0.5]} />
            <meshStandardMaterial color="#334155" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ——— Ondas no mar ———
// O oceano global foi removido: havia dois planos de água sobrepostos
// (aqui e em cada CityLayer) e isso causava flicker. O chão global em
// CityWorld cobre todo o mapa.

/** Plugin principal de paisagem */
export function LandscapePlugin() {
  const { inGameHour }: any = useGame();
  const night = getDayCycle(inGameHour).nightFactor;
  return (
    <group name="landscape-plugin">
      <StreetFurniture night={night} />
      <BirdFlock />
    </group>
  );
}
