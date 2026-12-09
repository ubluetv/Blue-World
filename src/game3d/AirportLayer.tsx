/**
 * AirportLayer — Aeroporto da Blue City.
 *
 * Terminal de vidro, pista de descolagem com marcas, torre de controlo
 * e aviões em manobra (decagem e aterragem). É aqui que o jogador
 * apanha um voo e sobrevoa o arquipélago sem limite de altitude.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { clearColliders, setColliders } from './collisionWorld';

const AIRPORT = { x: 380, z: -260 };
const RUNWAY = { x: 300, z: -330, len: 320, width: 34 };

/** Avião simplificado (usado no terminal e nas manobras) */
function Plane({ color = '#f8fafc', accent = '#0ea5e9' }: { color?: string; accent?: string }) {
  return (
    <group>
      {/* Fuselagem */}
      <mesh castShadow>
        <cylinderGeometry args={[1.05, 0.6, 17, 14]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[0, 0, 8.4]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.6, 2.8, 14]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[0, 0.55, -6.2]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[1, 3.6, 14]} />
        <meshStandardMaterial color={color} metalness={0.55} roughness={0.3} />
      </mesh>
      {/* Cockpit */}
      <mesh castShadow position={[0, 0.85, 4.8]}>
        <sphereGeometry args={[0.78, 14, 10]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.08} transparent opacity={0.75} />
      </mesh>
      {/* Asas */}
      <mesh castShadow position={[0, 0.1, 0.4]}>
        <boxGeometry args={[23, 0.38, 4]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Estabilizadores */}
      <mesh castShadow position={[0, 0.7, -7]}>
        <boxGeometry args={[8, 0.28, 2.1]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.45} />
      </mesh>
      {/* Motores */}
      {[-3.9, 3.9].map((ex, i) => (
        <group key={i} position={[ex, -0.4, 1.8]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.68, 0.68, 2.8, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 1.5]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.55, 0.55, 10]} />
            <meshBasicMaterial color="#94a3b8" transparent opacity={0.5} />
          </mesh>
        </group>
      ))}
      {/* Faixa Blue */}
      <mesh position={[0, 0.05, 0.4]}>
        <boxGeometry args={[23.1, 0.44, 0.7]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} metalness={0.4} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Terminal de vidro com estrutura em curva */
function Terminal() {
  return (
    <group position={[AIRPORT.x, 0, AIRPORT.z + 42]}>
      {/* Corpo do terminal */}
      <mesh castShadow receiveShadow position={[0, 4, 0]}>
        <boxGeometry args={[56, 8, 26]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.18} transparent opacity={0.85} />
      </mesh>
      {/* Cobertura curva */}
      <mesh castShadow position={[0, 8.6, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[13, 13, 56, 20, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.25} side={THREE.DoubleSide} />
      </mesh>
      {/* Pilares */}
      {[-22, -11, 0, 11, 22].map((px) => (
        <mesh key={px} castShadow position={[px, 4, 13]}>
          <cylinderGeometry args={[0.5, 0.6, 8, 10]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {/* Porta de embarque */}
      <mesh position={[0, 3, 13.2]}>
        <planeGeometry args={[40, 5]} />
        <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.3} />
      </mesh>
      {/* Placa do terminal */}
      <mesh position={[0, 9.6, 12]}>
        <planeGeometry args={[26, 2.4]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
      {/* Entrada de vidro */}
      <mesh position={[0, 2.4, 20]}>
        <boxGeometry args={[30, 4.8, 0.6]} />
        <meshStandardMaterial color="#bae6fd" metalness={0.8} roughness={0.08} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

/** Torre de controlo */
function ControlTower() {
  return (
    <group position={[424, 0, -196]}>
      <mesh castShadow receiveShadow position={[0, 14, 0]}>
        <cylinderGeometry args={[2.2, 3.4, 28, 12]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.35} roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 29, 0]}>
        <cylinderGeometry args={[5.2, 3.6, 5, 14]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[0, 29.2, 0]}>
        <cylinderGeometry args={[5.0, 5.0, 3.4, 14]} />
        <meshStandardMaterial color="#bae6fd" metalness={0.85} roughness={0.06} transparent opacity={0.62} />
      </mesh>
      <mesh position={[0, 32.4, 0]}>
        <cylinderGeometry args={[5.4, 5.4, 0.5, 14]} />
        <meshStandardMaterial color="#f59e0b" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, 34.5, 0]}>
        <cylinderGeometry args={[0.12, 0.18, 4, 6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 36.6, 0]}>
        <sphereGeometry args={[0.32, 8, 8]} />
        <meshBasicMaterial color="#ef4444" toneMapped={false} />
      </mesh>
      <pointLight position={[0, 29, 0]} intensity={12} distance={40} color="#fbbf24" />
    </group>
  );
}

/** Pista de descolagem com marcas */
function Runway() {
  const stripes = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 22; i++) out.push(-RUNWAY.len / 2 + 14 + i * 14);
    return out;
  }, []);
  const lights = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      out.push({ x: RUNWAY.x - RUNWAY.len / 2 + t * RUNWAY.len, z: RUNWAY.z - RUNWAY.width / 2 - 2 });
      out.push({ x: RUNWAY.x - RUNWAY.len / 2 + t * RUNWAY.len, z: RUNWAY.z + RUNWAY.width / 2 + 2 });
    }
    return out;
  }, []);

  return (
    <group>
      {/* Asfalto */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RUNWAY.x, 0.05, RUNWAY.z]} receiveShadow>
        <planeGeometry args={[RUNWAY.len, RUNWAY.width]} />
        <meshStandardMaterial color="#1e293b" roughness={0.95} />
      </mesh>
      {/* Marcas centrais */}
      {stripes.map((s, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[RUNWAY.x + s, 0.07, RUNWAY.z]}>
          <planeGeometry args={[7, 1.4]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      ))}
      {/* Bordas */}
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[RUNWAY.x, 0.065, RUNWAY.z + s * (RUNWAY.width / 2 - 2)]}>
          <planeGeometry args={[RUNWAY.len, 0.8]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      ))}
      {/* Balizas */}
      {lights.map((l, i) => (
        <mesh key={i} position={[l.x, 0.35, l.z]}>
          <sphereGeometry args={[0.42, 8, 6]} />
          <meshBasicMaterial color="#67e8f9" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Aviões em manobra — decagem e aterragem */
function AirTraffic() {
  const planes = useRef<THREE.Group[]>([]);

  const traffic = useMemo(
    () => [
      { t: 0, phase: 'takeoff', x: RUNWAY.x - 120, z: RUNWAY.z, alt: 0, speed: 42, rot: -Math.PI / 2, color: '#f8fafc' },
      { t: 0, phase: 'landing', x: RUNWAY.x + 150, z: RUNWAY.z, alt: 90, speed: 34, rot: Math.PI / 2, color: '#e2e8f0' },
      { t: 0, phase: 'circuit', x: 0, z: 0, alt: 220, speed: 52, rot: 0, color: '#cbd5e1' },
    ],
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    traffic.forEach((tr, i) => {
      const g = planes.current[i];
      if (!g) return;

      if (tr.phase === 'takeoff') {
        tr.x += tr.speed * dt;
        tr.alt = Math.max(0, tr.alt + (tr.x > RUNWAY.x - 60 ? 8 : 1.5) * dt);
        tr.rot = -Math.PI / 2 + (tr.alt > 12 ? 0.5 : 0);
        if (tr.x > RUNWAY.x + 190) {
          tr.x = RUNWAY.x - 200;
          tr.alt = 0;
        }
      } else if (tr.phase === 'landing') {
        tr.x -= tr.speed * dt;
        tr.alt = Math.max(0, tr.alt - (tr.x < RUNWAY.x + 120 ? 7 : 1.2) * dt);
        tr.rot = Math.PI / 2 - (tr.alt > 12 ? 0.5 : 0);
        if (tr.x < RUNWAY.x - 190) {
          tr.x = RUNWAY.x + 200;
          tr.alt = 140;
        }
      } else {
        // circuito sobre a cidade
        const a = t * 0.16;
        tr.x = Math.cos(a) * 380;
        tr.z = Math.sin(a) * 380;
        tr.alt = 200 + Math.sin(t * 0.4) * 60;
        tr.rot = -a + Math.PI / 2;
      }

      g.position.set(tr.x, tr.alt, tr.z);
      g.rotation.y = tr.rot;
      g.rotation.z = tr.phase === 'circuit' ? 0.28 : 0;
    });
  });

  return (
    <group>
      {traffic.map((tr, i) => (
        <group key={i} ref={(el) => { if (el) planes.current[i] = el; }}>
          <Plane color={tr.color} accent={i === 2 ? '#a855f7' : '#0ea5e9'} />
        </group>
      ))}
    </group>
  );
}

/** Aviões estacionados no terminal */
function ParkedPlanes() {
  const parked = useMemo(
    () => [
      { x: AIRPORT.x - 34, z: AIRPORT.z + 30, rot: Math.PI / 2, color: '#f1f5f9' },
      { x: AIRPORT.x - 34, z: AIRPORT.z + 8, rot: Math.PI / 2, color: '#e2e8f0' },
      { x: AIRPORT.x + 30, z: AIRPORT.z + 30, rot: -Math.PI / 2, color: '#f8fafc' },
    ],
    []
  );
  return (
    <group>
      {parked.map((p, i) => (
        <group key={i} position={[p.x, 2.2, p.z]} rotation={[0, p.rot, 0]} scale={0.78}>
          <Plane color={p.color} accent={i === 1 ? '#f59e0b' : '#0ea5e9'} />
        </group>
      ))}
    </group>
  );
}

/** Placa de boas-vindas do aeroporto */
function AirportSign() {
  return (
    <group position={[AIRPORT.x, 0, AIRPORT.z + 70]}>
      <mesh castShadow position={[0, 3.2, 0]}>
        <boxGeometry args={[22, 5.4, 0.5]} />
        <meshStandardMaterial color="#0b1220" />
      </mesh>
      <mesh position={[0, 3.2, 0.28]}>
        <planeGeometry args={[20, 4]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
      <mesh castShadow position={[-9, 1.6, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 3.2, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh castShadow position={[9, 1.6, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 3.2, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
}

export function AirportLayer() {
  // Terminal, torre e aviões estacionados são sólidos.
  useEffect(() => {
    setColliders('airport', {
      boxes: [
        { minX: AIRPORT.x - 28, maxX: AIRPORT.x + 28, minZ: AIRPORT.z + 29, maxZ: AIRPORT.z + 55 },
      ],
      circles: [
        { x: 424, z: -196, r: 4.1 },
        { x: AIRPORT.x - 34, z: AIRPORT.z + 30, r: 5.2 },
        { x: AIRPORT.x - 34, z: AIRPORT.z + 8, r: 5.2 },
        { x: AIRPORT.x + 30, z: AIRPORT.z + 30, r: 5.2 },
        { x: AIRPORT.x, z: AIRPORT.z + 70, r: 1.0 },
      ],
    });
    return () => clearColliders('airport');
  }, []);

  return (
    <group name="airport">
      <Terminal />
      <ControlTower />
      <Runway />
      <ParkedPlanes />
      <AirTraffic />
      <AirportSign />
      {/* Baliza de Chamada do jogador (para saber onde apanhar o voo) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[AIRPORT.x, 0.08, AIRPORT.z + 12]}>
        <ringGeometry args={[7, 8.4, 32]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.6} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Posição do aeroporto (usada pelo botão de voo) */
export const AIRPORT_POS = AIRPORT;
