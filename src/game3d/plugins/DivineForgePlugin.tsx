/**
 * DivineForgePlugin — plugin especial de alta qualidade do Blue World.
 *
 * Constrói objetos e personagens 3D detalhados para a Igreja da Luz Divina:
 *  • Fachada exterior com torre sineira, rosácea, vitrais e cruz dourada
 *  • Santuário interior com altar, púlpito, bancos, colunas, arcos, castiçais,
 *    lustres, anjos e vitrais
 *  • Pastor automático (personagem articulado) que ganha vida quando o
 *    sermão está a ser pregado
 *  • Fiéis sentados nos bancos, gerados pelo Character Forge
 *
 * O plugin é usado pelo CityLayer (exterior) e pelo InteriorLayer (interior),
 * mantendo a mesma geometria de colisão/posição do resto do motor.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM, seatsForInterior, type InteriorSeat } from '../interiorLayout';
import { worldBus } from '../worldBus';
import { bubbleTexture, markerTexture, signTexture, stainedGlassTexture } from '../textures';
import { CharacterModel, type CharacterMotion } from '../CharacterModel';
import { churchSermon } from '../churchSermon';

const GOLD = '#facc15';
const GOLD_DARK = '#b45309';
const WOOD = '#5b3a1e';
const WOOD_LIGHT = '#7c4a24';
const STONE = '#d6d3d1';
const STONE_DARK = '#a8a29e';

// ---------------------------------------------------------------------------
// Objetos sagrados reutilizáveis
// ---------------------------------------------------------------------------

/** Chama de vela com oscilação suave (sem luzes extra por vela). */
function CandleFlame({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker = 0.82 + Math.sin(t * 9 + position[0] * 3.1) * 0.11 + Math.sin(t * 17 + position[2]) * 0.06;
    if (ref.current) {
      ref.current.scale.set(scale * (0.9 + flicker * 0.1), scale * flicker, scale * (0.9 + flicker * 0.1));
    }
  });
  return (
    <group position={position}>
      <mesh ref={ref}>
        <coneGeometry args={[0.055, 0.22, 8]} />
        <meshBasicMaterial color="#fde68a" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.07, 0]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial color="#f97316" transparent opacity={0.75} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Vela de cera com pavio e chama. */
function Candle({ position, height = 0.72 }: { position: [number, number, number]; height?: number }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.055, 0.065, height, 10]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.72} />
      </mesh>
      <mesh position={[0, height + 0.015, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.05, 6]} />
        <meshStandardMaterial color="#292524" />
      </mesh>
      <CandleFlame position={[0, height + 0.15, 0]} />
    </group>
  );
}

/** Castiçal de ferro com cinco velas — um de cada lado do altar. */
function CandleRack({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.1, 12]} />
        <meshStandardMaterial color="#1c1917" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh castShadow position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 1.35, 8]} />
        <meshStandardMaterial color="#292524" metalness={0.75} roughness={0.3} />
      </mesh>
      <mesh castShadow position={[0, 1.24, 0]}>
        <boxGeometry args={[2.0, 0.07, 0.09]} />
        <meshStandardMaterial color="#292524" metalness={0.75} roughness={0.3} />
      </mesh>
      {[-0.8, -0.4, 0, 0.4, 0.8].map((x, i) => (
        <group key={i} position={[x, 1.28, 0]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.24, 10]} />
            <meshStandardMaterial color="#facc15" metalness={0.65} roughness={0.3} />
          </mesh>
          <Candle position={[0, 0.24, 0]} height={0.5 + (i % 2) * 0.08} />
        </group>
      ))}
    </group>
  );
}

/** Banco de igreja em madeira, com joelheira e entalhes dourados. */
function Pew({ seat }: { seat: InteriorSeat }) {
  return (
    <group position={[seat.x, 0, seat.z]} rotation={[0, seat.rot, 0]}>
      {/* assento */}
      <mesh castShadow position={[0, 0.52, 0]}>
        <boxGeometry args={[4.1, 0.14, 0.62]} />
        <meshStandardMaterial color={WOOD_LIGHT} roughness={0.62} />
      </mesh>
      {/* encosto */}
      <mesh castShadow position={[0, 0.95, -0.3]}>
        <boxGeometry args={[4.1, 0.82, 0.12]} />
        <meshStandardMaterial color={WOOD} roughness={0.68} />
      </mesh>
      {/* remate dourado do encosto */}
      <mesh position={[0, 1.38, -0.3]}>
        <boxGeometry args={[4.16, 0.07, 0.18]} />
        <meshStandardMaterial color={GOLD_DARK} metalness={0.65} roughness={0.3} />
      </mesh>
      {/* painéis laterais entalhados */}
      {[-2.02, 2.02].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh castShadow position={[0, 0.55, 0]}>
            <boxGeometry args={[0.16, 1.1, 0.7]} />
            <meshStandardMaterial color={WOOD} roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.16, 0]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color={GOLD_DARK} metalness={0.55} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* pernas */}
      {[-1.8, 1.8].map((x) => (
        <group key={x}>
          <mesh castShadow position={[x, 0.25, 0.22]}>
            <boxGeometry args={[0.13, 0.5, 0.13]} />
            <meshStandardMaterial color={WOOD} roughness={0.75} />
          </mesh>
          <mesh castShadow position={[x, 0.25, -0.22]}>
            <boxGeometry args={[0.13, 0.5, 0.13]} />
            <meshStandardMaterial color={WOOD} roughness={0.75} />
          </mesh>
        </group>
      ))}
      {/* joelheira */}
      <mesh castShadow position={[0, 0.18, 0.38]}>
        <boxGeometry args={[3.9, 0.09, 0.28]} />
        <meshStandardMaterial color={WOOD_LIGHT} roughness={0.7} />
      </mesh>
      {/* cruz dourada discreta no encosto */}
      <group position={[0, 0.98, -0.365]}>
        <mesh>
          <boxGeometry args={[0.05, 0.28, 0.03]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} emissive={GOLD} emissiveIntensity={0.18} />
        </mesh>
        <mesh position={[0, 0.045, 0]}>
          <boxGeometry args={[0.2, 0.05, 0.03]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} emissive={GOLD} emissiveIntensity={0.18} />
        </mesh>
      </group>
    </group>
  );
}

/** Altar-mor em mármore, com toalha, cruz, Bíblia e velas. */
function Altar() {
  return (
    <group position={[ROOM.x, 0.62, ROOM.z - 7.85]}>
      {/* mesa */}
      <mesh castShadow position={[0, 0.55, 0]}>
        <boxGeometry args={[4.4, 1.05, 1.45]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]}>
        <boxGeometry args={[4.7, 0.12, 1.7]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.24} metalness={0.12} />
      </mesh>
      {/* toalha frontal com cruz */}
      <mesh position={[0, 0.55, 0.74]}>
        <boxGeometry args={[4.0, 1.0, 0.06]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.68, 0.78]}>
        <boxGeometry args={[0.09, 0.52, 0.03]} />
        <meshStandardMaterial color={GOLD} metalness={0.75} roughness={0.25} emissive={GOLD} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 0.78, 0.78]}>
        <boxGeometry args={[0.34, 0.09, 0.03]} />
        <meshStandardMaterial color={GOLD} metalness={0.75} roughness={0.25} emissive={GOLD} emissiveIntensity={0.2} />
      </mesh>
      {/* Bíblia aberta */}
      <group position={[0, 1.18, 0.18]} rotation={[0, 0.1, 0]}>
        <mesh castShadow position={[0, 0.02, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.78, 0.05, 0.5]} />
          <meshStandardMaterial color="#1c1917" roughness={0.65} />
        </mesh>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.06, 0]} rotation={[0, 0, x > 0 ? -0.08 : 0.08]}>
            <boxGeometry args={[0.36, 0.03, 0.44]} />
            <meshStandardMaterial color="#fefce8" roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* velas do altar */}
      <Candle position={[-1.55, 1.18, 0.1]} height={0.7} />
      <Candle position={[1.55, 1.18, 0.1]} height={0.7} />
      {/* cálice */}
      <group position={[1.0, 1.2, -0.25]}>
        <mesh>
          <cylinderGeometry args={[0.14, 0.07, 0.22, 12]} />
          <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.18, 0.14, 0.06, 12]} />
          <meshStandardMaterial color="#fde68a" metalness={0.7} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

/** Púlpito de madeira com livro aberto e detalhes dourados. */
function Pulpit() {
  return (
    <group position={[ROOM.x - 3.7, 0, ROOM.z - 5.45]}>
      <mesh castShadow position={[0, 0.2, 0]}>
        <boxGeometry args={[1.7, 0.4, 1.5]} />
        <meshStandardMaterial color={WOOD} roughness={0.72} />
      </mesh>
      <mesh castShadow position={[0, 0.82, 0]}>
        <boxGeometry args={[1.15, 1.1, 1.0]} />
        <meshStandardMaterial color={WOOD_LIGHT} roughness={0.68} />
      </mesh>
      <mesh castShadow position={[0, 1.42, 0]} rotation={[-0.32, 0, 0]}>
        <boxGeometry args={[1.5, 0.12, 1.15]} />
        <meshStandardMaterial color={WOOD} roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.53, 0.12]} rotation={[-0.32, 0, 0]}>
        <boxGeometry args={[1.05, 0.06, 0.72]} />
        <meshStandardMaterial color="#fefce8" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.58, 0.13]} rotation={[-0.32, 0, 0]}>
        <boxGeometry args={[0.08, 0.03, 0.58]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      <mesh position={[0, 1.44, -0.46]}>
        <boxGeometry args={[1.2, 0.08, 0.08]} />
        <meshStandardMaterial color={GOLD_DARK} metalness={0.6} roughness={0.3} />
      </mesh>
      {/* cruz no frontal */}
      <group position={[0, 0.95, 0.51]}>
        <mesh>
          <boxGeometry args={[0.06, 0.34, 0.03]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} emissive={GOLD} emissiveIntensity={0.2} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.26, 0.06, 0.03]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} emissive={GOLD} emissiveIntensity={0.2} />
        </mesh>
      </group>
    </group>
  );
}

/** Anjo de mármore com asas e auréola dourada. */
function ForgeAngel({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.55, 0.7, 0.5, 12]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.65} />
      </mesh>
      <mesh castShadow position={[0, 1.15, 0]}>
        <coneGeometry args={[0.52, 1.55, 14]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.5} />
      </mesh>
      <mesh castShadow position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.2, 14, 12]} />
        <meshStandardMaterial color="#f1d7bd" roughness={0.55} />
      </mesh>
      <mesh castShadow position={[0, 2.04, -0.02]} scale={[1.02, 0.6, 1.02]}>
        <sphereGeometry args={[0.2, 14, 10]} />
        <meshStandardMaterial color="#f5d0a9" roughness={0.8} />
      </mesh>
      {/* auréola */}
      <mesh position={[0, 2.12, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.035, 8, 24]} />
        <meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2} emissive={GOLD} emissiveIntensity={0.55} />
      </mesh>
      {/* asas em três camadas de penas */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.42, 1.55, -0.18]} rotation={[0, side * 0.55, side * -0.35]}>
          {[0, 1, 2].map((layer) => (
            <mesh key={layer} castShadow position={[side * layer * 0.22, layer * 0.14, -layer * 0.04]} scale={[1, 1, 0.28]}>
              <coneGeometry args={[0.34 - layer * 0.06, 0.9 + layer * 0.18, 5]} />
              <meshStandardMaterial color={layer % 2 ? '#e2e8f0' : '#f8fafc'} roughness={0.55} />
            </mesh>
          ))}
        </group>
      ))}
      {/* mãos em oração */}
      <mesh position={[0, 1.42, 0.24]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.16, 0.34, 0.12]} />
        <meshStandardMaterial color="#f1d7bd" roughness={0.6} />
      </mesh>
    </group>
  );
}

/** Janela em lanceta com vitral e moldura de pedra. */
function LancetWindow({
  position,
  rotation = 0,
  scale = 1,
  texture,
  night = 0,
}: {
  position: [number, number, number];
  rotation?: number;
  scale?: number;
  texture: THREE.Texture;
  night?: number;
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh>
        <planeGeometry args={[3.0, 4.0]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#fef3c7"
          emissiveIntensity={0.55 + night * 0.9}
          roughness={0.28}
          metalness={0.15}
          toneMapped={false}
        />
      </mesh>
      {/* moldura de pedra */}
      {[-1.66, 1.66].map((x) => (
        <mesh key={x} castShadow position={[x, 0, 0.02]}>
          <boxGeometry args={[0.18, 4.3, 0.16]} />
          <meshStandardMaterial color={STONE} roughness={0.72} />
        </mesh>
      ))}
      <mesh castShadow position={[0, -2.1, 0.02]}>
        <boxGeometry args={[3.5, 0.2, 0.16]} />
        <meshStandardMaterial color={STONE} roughness={0.72} />
      </mesh>
      <mesh castShadow position={[0, 2.1, 0.02]}>
        <boxGeometry args={[3.5, 0.2, 0.16]} />
        <meshStandardMaterial color={STONE} roughness={0.72} />
      </mesh>
      {/* mainel */}
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[0.08, 4.0, 0.05]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Lustre de ferro com velas — luz quente suspensa. */
function Chandelier({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.3, 6]} />
        <meshStandardMaterial color="#292524" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.9, 0.07, 8, 24]} />
        <meshStandardMaterial color="#292524" metalness={0.75} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 0.9, 0.02, Math.sin(a) * 0.9]}>
            <Candle position={[0, 0.02, 0]} height={0.3} />
          </group>
        );
      })}
      <pointLight position={[0, -0.1, 0]} intensity={0.55} distance={11} color="#fbbf24" />
    </group>
  );
}

/** Fiel sentado num banco — personagem completo do Character Forge. */
function CongregationMember({
  seed,
  name,
  position,
  rotation,
}: {
  seed: string;
  name: string;
  position: [number, number, number];
  rotation: number;
}) {
  const motion = useRef<CharacterMotion>({ moving: false, sprint: false, seated: true });
  return (
    <group position={[position[0], 0.8, position[2]]} rotation={[0, rotation, 0]}>
      <CharacterModel seed={seed} name={name} motionRef={motion} scale={0.56} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Personagem de alta qualidade: o pastor
// ---------------------------------------------------------------------------

export function PreacherAgent({
  position = [ROOM.x - 3.7, 0, ROOM.z - 6.5],
  rotation = 0,
}: {
  position?: [number, number, number];
  rotation?: number;
}) {
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const mouth = useRef<THREE.Group>(null!);
  const t0 = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    t0.current += dt;
    const t = t0.current;
    const speaking = churchSermon.isSpeaking();

    if (body.current) {
      body.current.position.y = Math.sin(t * 1.25) * 0.018;
      body.current.rotation.y = Math.sin(t * 0.32) * 0.05;
    }
    if (head.current) {
      head.current.rotation.y = Math.sin(t * 0.55) * 0.09;
      head.current.rotation.x = -0.03 + Math.sin(t * 0.9) * 0.025;
    }
    if (armR.current) {
      const gesture = speaking ? -0.95 + Math.sin(t * 2.3) * 0.34 : -0.12 + Math.sin(t * 0.8) * 0.05;
      armR.current.rotation.x = THREE.MathUtils.lerp(armR.current.rotation.x, gesture, Math.min(1, dt * 4));
      armR.current.rotation.z = THREE.MathUtils.lerp(armR.current.rotation.z, speaking ? -0.55 : -0.06, Math.min(1, dt * 4));
    }
    if (armL.current) {
      armL.current.rotation.x = THREE.MathUtils.lerp(armL.current.rotation.x, -0.72, Math.min(1, dt * 3));
      armL.current.rotation.z = THREE.MathUtils.lerp(armL.current.rotation.z, 0.28, Math.min(1, dt * 3));
    }
    if (mouth.current) {
      const open = speaking ? 0.35 + Math.abs(Math.sin(t * 10.5)) * 0.9 : 0.18;
      mouth.current.scale.y = THREE.MathUtils.lerp(mouth.current.scale.y, open, Math.min(1, dt * 16));
    }

    // O pastor participa no sistema de conversa por proximidade.
    const dPlayer = Math.hypot(position[0] - worldBus.playerX, position[2] - worldBus.playerZ);
    if (dPlayer < 7) {
      worldBus.nearbyNpc = {
        id: 'church-preacher',
        name: 'Pastor Elijah Blue',
        profession: 'Pastor • Igreja da Luz Divina',
        greeting: 'A paz do Senhor esteja contigo. Senta-te e ouve a palavra — há lugar para ti.',
        x: position[0],
        z: position[2],
        dist: dPlayer,
        greeted: true,
        color: GOLD,
      };
    }
  });

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <sprite position={[0, 2.65, 0]} scale={[3.3, 1.24, 1]}>
        <spriteMaterial
          map={bubbleTexture('Pastor Elijah Blue', 'A palavra está aberta', GOLD)}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>

      <group ref={body}>
        {/* ——— Hábito talar branco ——— */}
        <mesh castShadow position={[0, 0.82, 0]}>
          <cylinderGeometry args={[0.36, 0.64, 1.55, 18]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.68} />
        </mesh>
        {/* barra dourada */}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.65, 0.66, 0.12, 18]} />
          <meshStandardMaterial color={GOLD} metalness={0.65} roughness={0.3} />
        </mesh>
        {/* cinto / faixa */}
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.52, 0.54, 0.11, 18]} />
          <meshStandardMaterial color="#7c3aed" roughness={0.55} />
        </mesh>
        {/* estola roxa com cruzes */}
        {[-0.16, 0.16].map((x) => (
          <group key={x} position={[x, 1.16, 0.34]}>
            <mesh castShadow>
              <boxGeometry args={[0.15, 1.15, 0.035]} />
              <meshStandardMaterial color="#6d28d9" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.22, 0.025]}>
              <boxGeometry args={[0.04, 0.2, 0.015]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.26, 0.025]}>
              <boxGeometry args={[0.14, 0.04, 0.015]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, -0.38, 0.025]}>
              <boxGeometry args={[0.03, 0.15, 0.012]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* ombros e gola */}
        <mesh castShadow position={[0, 1.48, 0]}>
          <sphereGeometry args={[0.42, 18, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.62, 0]}>
          <cylinderGeometry args={[0.16, 0.18, 0.16, 12]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.64, 0.11]}>
          <boxGeometry args={[0.22, 0.1, 0.04]} />
          <meshStandardMaterial color="#111827" roughness={0.6} />
        </mesh>

        {/* ——— Cabeça detalhada ——— */}
        <group ref={head}>
          <mesh castShadow position={[0, 1.92, 0]}>
            <sphereGeometry args={[0.24, 24, 18]} />
            <meshStandardMaterial color="#c68642" roughness={0.55} />
          </mesh>
          <mesh castShadow position={[0, 1.78, 0.09]} scale={[0.72, 0.5, 0.68]}>
            <sphereGeometry args={[0.2, 16, 12]} />
            <meshStandardMaterial color="#c68642" roughness={0.6} />
          </mesh>
          {/* orelhas */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.235, 1.92, 0]}>
              <sphereGeometry args={[0.05, 10, 8]} />
              <meshStandardMaterial color="#b06f35" roughness={0.62} />
            </mesh>
          ))}
          {/* olhos */}
          {[-1, 1].map((side) => (
            <group key={`eye-${side}`} position={[side * 0.085, 1.97, 0.205]}>
              <mesh>
                <sphereGeometry args={[0.035, 12, 10]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, 0.022]}>
                <sphereGeometry args={[0.017, 10, 8]} />
                <meshStandardMaterial color="#3f2305" roughness={0.35} />
              </mesh>
            </group>
          ))}
          {/* sobrancelhas */}
          {[-1, 1].map((side) => (
            <mesh key={`brow-${side}`} position={[side * 0.085, 2.045, 0.21]} rotation={[0, 0, side * 0.12]}>
              <boxGeometry args={[0.09, 0.02, 0.02]} />
              <meshStandardMaterial color="#9ca3af" roughness={0.8} />
            </mesh>
          ))}
          {/* nariz */}
          <mesh position={[0, 1.92, 0.235]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.035, 0.08, 7]} />
            <meshStandardMaterial color="#b06f35" roughness={0.6} />
          </mesh>
          {/* boca articulada */}
          <group ref={mouth} position={[0, 1.83, 0.222]}>
            <mesh>
              <boxGeometry args={[0.11, 0.035, 0.022]} />
              <meshStandardMaterial color="#7c2d12" roughness={0.55} />
            </mesh>
          </group>
          {/* barba grisalha */}
          <mesh castShadow position={[0, 1.76, 0.075]} scale={[0.78, 0.62, 0.72]}>
            <sphereGeometry args={[0.21, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
            <meshStandardMaterial color="#d1d5db" roughness={0.9} transparent opacity={0.95} />
          </mesh>
          {/* bigode */}
          <mesh position={[0, 1.855, 0.225]} rotation={[0.1, 0, 0]}>
            <boxGeometry args={[0.15, 0.022, 0.025]} />
            <meshStandardMaterial color="#d1d5db" roughness={0.9} />
          </mesh>
          {/* cabelo curto grisalho */}
          <mesh castShadow position={[0, 2.05, -0.02]} scale={[1.02, 0.62, 1.02]}>
            <sphereGeometry args={[0.245, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#d1d5db" roughness={0.85} />
          </mesh>
          {/* cruz ao peito */}
          <group position={[0, 1.4, 0.38]}>
            <mesh>
              <boxGeometry args={[0.035, 0.2, 0.02]} />
              <meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2} emissive={GOLD} emissiveIntensity={0.25} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[0.14, 0.035, 0.02]} />
              <meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2} emissive={GOLD} emissiveIntensity={0.25} />
            </mesh>
          </group>
        </group>

        {/* ——— Braços articulados ——— */}
        <group ref={armL} position={[-0.48, 1.42, 0]}>
          <mesh castShadow position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.11, 0.5, 6, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.66} />
          </mesh>
          <group position={[0, -0.6, 0.12]}>
            <mesh castShadow position={[0, -0.08, 0]}>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshStandardMaterial color="#c68642" roughness={0.55} />
            </mesh>
            {/* Bíblia segurada pela mão esquerda */}
            <group position={[0, -0.16, 0.16]} rotation={[0.25, 0, 0.05]}>
              <mesh castShadow>
                <boxGeometry args={[0.36, 0.46, 0.12]} />
                <meshStandardMaterial color="#7f1d1d" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.065]}>
                <boxGeometry args={[0.3, 0.4, 0.02]} />
                <meshStandardMaterial color="#fefce8" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0, 0.08]}>
                <boxGeometry args={[0.04, 0.34, 0.01]} />
                <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
              </mesh>
            </group>
          </group>
        </group>
        <group ref={armR} position={[0.48, 1.42, 0]}>
          <mesh castShadow position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.11, 0.5, 6, 12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.66} />
          </mesh>
          <mesh castShadow position={[0, -0.62, 0]}>
            <sphereGeometry args={[0.1, 12, 10]} />
            <meshStandardMaterial color="#c68642" roughness={0.55} />
          </mesh>
        </group>

        {/* ——— Pés ——— */}
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} castShadow position={[x, 0.06, 0.12]}>
            <boxGeometry args={[0.2, 0.12, 0.38]} />
            <meshStandardMaterial color="#1c1917" roughness={0.65} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Interior da igreja
// ---------------------------------------------------------------------------

export function ChurchSanctuary({ name }: { name: string }) {
  const pews = useMemo(() => seatsForInterior(name || 'Igreja da Luz Divina', 'church'), [name]);
  const sign = useMemo(() => signTexture(name || 'Igreja da Luz Divina', GOLD), [name]);
  const rose = useMemo(() => stainedGlassTexture('rose'), []);
  const lancet = useMemo(() => stainedGlassTexture('lancet'), []);

  return (
    <group>
      {/* ——— Piso de mármore e tapete central ——— */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROOM.x, 0.045, ROOM.z]} receiveShadow>
        <planeGeometry args={[ROOM.w - 0.4, ROOM.d - 0.4]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.3} metalness={0.12} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROOM.x, 0.06, ROOM.z + 1.4]}>
        <planeGeometry args={[3.2, 15.5]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.92} />
      </mesh>
      {[-1.62, 1.62].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[ROOM.x + x, 0.065, ROOM.z + 1.4]}>
          <planeGeometry args={[0.1, 15.5]} />
          <meshStandardMaterial color={GOLD} metalness={0.55} roughness={0.4} emissive={GOLD} emissiveIntensity={0.12} />
        </mesh>
      ))}

      {/* ——— Lambris de madeira ——— */}
      {[-1, 1].map((side) => (
        <mesh key={`wain-${side}`} position={[ROOM.x + side * (ROOM.w / 2 - 0.22), 0.72, ROOM.z]}>
          <boxGeometry args={[0.18, 1.44, ROOM.d - 0.6]} />
          <meshStandardMaterial color={WOOD} roughness={0.72} />
        </mesh>
      ))}
      <mesh position={[ROOM.x, 0.72, ROOM.z - ROOM.d / 2 + 0.22]}>
        <boxGeometry args={[ROOM.w - 0.6, 1.44, 0.18]} />
        <meshStandardMaterial color={WOOD} roughness={0.72} />
      </mesh>

      {/* ——— Colunas e arcos ——— */}
      {[-1, 1].flatMap((side) =>
        [-6, -2, 2, 6].map((oz) => (
          <group key={`col-${side}-${oz}`} position={[ROOM.x + side * 7.6, 0, ROOM.z + oz]}>
            <mesh castShadow position={[0, 0.2, 0]}>
              <boxGeometry args={[1.1, 0.4, 1.1]} />
              <meshStandardMaterial color={STONE_DARK} roughness={0.68} />
            </mesh>
            <mesh castShadow position={[0, 2.1, 0]}>
              <cylinderGeometry args={[0.32, 0.38, 3.8, 14]} />
              <meshStandardMaterial color={STONE} roughness={0.58} />
            </mesh>
            <mesh position={[0, 3.95, 0]}>
              <cylinderGeometry args={[0.44, 0.44, 0.14, 14]} />
              <meshStandardMaterial color={GOLD_DARK} metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh castShadow position={[0, 4.2, 0]}>
              <boxGeometry args={[1.0, 0.34, 1.0]} />
              <meshStandardMaterial color={STONE} roughness={0.62} />
            </mesh>
          </group>
        ))
      )}
      {[-6, -2, 2, 6].map((oz) => (
        <mesh key={`arch-${oz}`} position={[ROOM.x, 4.4, ROOM.z + oz]} scale={[1, 0.26, 1]}>
          <torusGeometry args={[7.6, 0.15, 8, 32, Math.PI]} />
          <meshStandardMaterial color={STONE} roughness={0.6} />
        </mesh>
      ))}

      {/* ——— Vitrais laterais ——— */}
      {[-1, 1].flatMap((side) =>
        [-5, -1, 3].map((oz) => (
          <LancetWindow
            key={`win-${side}-${oz}`}
            position={[ROOM.x + side * (ROOM.w / 2 - 0.18), 3.1, ROOM.z + oz]}
            rotation={side < 0 ? Math.PI / 2 : -Math.PI / 2}
            scale={0.72}
            texture={lancet}
            night={0.35}
          />
        ))
      )}

      {/* ——— Parede do fundo: rosácea, cruz e painéis ——— */}
      <mesh position={[ROOM.x, 3.25, ROOM.z - ROOM.d / 2 + 0.26]}>
        <planeGeometry args={[8.6, 3.0]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.8} />
      </mesh>
      <mesh position={[ROOM.x, 4.35, ROOM.z - ROOM.d / 2 + 0.32]}>
        <circleGeometry args={[1.55, 40]} />
        <meshStandardMaterial
          map={rose}
          emissiveMap={rose}
          emissive="#fef3c7"
          emissiveIntensity={0.85}
          roughness={0.25}
          metalness={0.12}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[ROOM.x, 4.35, ROOM.z - ROOM.d / 2 + 0.34]} rotation={[0, 0, 0]}>
        <torusGeometry args={[1.66, 0.09, 10, 40]} />
        <meshStandardMaterial color={STONE} roughness={0.6} />
      </mesh>
      {/* Cruz atrás do altar */}
      <group position={[ROOM.x, 3.0, ROOM.z - ROOM.d / 2 + 0.4]}>
        <mesh castShadow>
          <boxGeometry args={[0.26, 3.8, 0.18]} />
          <meshStandardMaterial color={WOOD} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.1, 0.26, 0.18]} />
          <meshStandardMaterial color={WOOD} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.12]}>
          <boxGeometry args={[0.08, 3.5, 0.04]} />
          <meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.2} emissive={GOLD} emissiveIntensity={0.22} />
        </mesh>
      </group>

      {/* ——— Plataforma e altar ——— */}
      {[0, 1, 2].map((i) => (
        <mesh key={`step-${i}`} castShadow position={[ROOM.x, 0.12 + i * 0.22, ROOM.z - 8.2 + i * 0.35]}>
          <boxGeometry args={[10 - i * 1.7, 0.24, 4 - i * 0.7]} />
          <meshStandardMaterial color={STONE} roughness={0.5} metalness={0.08} />
        </mesh>
      ))}
      <Altar />
      <Pulpit />
      <PreacherAgent />

      {/* ——— Bancos ——— */}
      {pews.map((seat) => (
        <Pew key={seat.id} seat={seat} />
      ))}

      {/* ——— Anjos ladeando o altar ——— */}
      <ForgeAngel position={[ROOM.x - 6.4, 0, ROOM.z - 8.5]} rotation={0.35} />
      <ForgeAngel position={[ROOM.x + 6.4, 0, ROOM.z - 8.5]} rotation={-0.35} />

      {/* ——— Castiçais ——— */}
      <CandleRack position={[ROOM.x - 6.4, 0, ROOM.z - 5.3]} rotation={0.3} />
      <CandleRack position={[ROOM.x + 6.4, 0, ROOM.z - 5.3]} rotation={-0.3} />

      {/* ——— Lustres ——— */}
      <Chandelier position={[ROOM.x, 5.35, ROOM.z - 2.8]} />
      <Chandelier position={[ROOM.x, 5.35, ROOM.z + 3.4]} />

      {/* ——— Pia de água benta ——— */}
      <group position={[ROOM.x - 2.7, 0, ROOM.z + 7.6]}>
        <mesh castShadow position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.22, 0.34, 0.9, 12]} />
          <meshStandardMaterial color={STONE} roughness={0.6} />
        </mesh>
        <mesh castShadow position={[0, 0.94, 0]}>
          <cylinderGeometry args={[0.52, 0.34, 0.22, 16]} />
          <meshStandardMaterial color={STONE} roughness={0.55} />
        </mesh>
        <mesh position={[0, 1.04, 0]}>
          <circleGeometry args={[0.4, 20]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} transparent opacity={0.8} />
        </mesh>
      </group>

      {/* ——— Fiéis sentados ——— */}
      <CongregationMember seed="church-member-ana" name="Ana Blue" position={[ROOM.x - 5.3, 0, ROOM.z - 3]} rotation={Math.PI} />
      <CongregationMember seed="church-member-tomas" name="Tomás Blue" position={[ROOM.x + 5.3, 0, ROOM.z - 3]} rotation={Math.PI} />
      <CongregationMember seed="church-member-lia" name="Lia Blue" position={[ROOM.x - 5.3, 0, ROOM.z + 3]} rotation={Math.PI} />
      <CongregationMember seed="church-member-miguel" name="Miguel Blue" position={[ROOM.x + 5.3, 0, ROOM.z + 3]} rotation={Math.PI} />

      {/* ——— Placa com o nome da igreja ——— */}
      <mesh position={[ROOM.x, 4.8, ROOM.z + ROOM.d / 2 - 0.34]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[6.6, 1.55]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>

      {/* ——— Iluminação quente do santuário ——— */}
      <pointLight position={[ROOM.x, 4.6, ROOM.z - 5.5]} intensity={1.5} distance={22} color="#fbbf24" />
      <pointLight position={[ROOM.x, 3.6, ROOM.z + 5.0]} intensity={0.7} distance={18} color="#fde68a" />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Exterior da igreja
// ---------------------------------------------------------------------------

export function ChurchExterior({
  spec,
  night = 0,
  padColor = '#cbd5e1',
}: {
  spec: { pos: [number, number, number]; name: string };
  night?: number;
  padColor?: string;
}) {
  const sign = useMemo(() => signTexture(spec.name || 'Igreja da Luz Divina', GOLD), [spec.name]);
  const marker = useMemo(() => markerTexture('Igreja • Portas abertas', GOLD), []);
  const rose = useMemo(() => stainedGlassTexture('rose'), []);
  const lancet = useMemo(() => stainedGlassTexture('lancet'), []);

  return (
    <group position={spec.pos}>
      {/* ——— Lote e adro ——— */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color={padColor} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#b8b2a7" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 1.5]} receiveShadow>
        <planeGeometry args={[14, 16]} />
        <meshStandardMaterial color="#d6d3d1" roughness={0.82} />
      </mesh>
      {/* caminho até à porta */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 8.4]}>
        <planeGeometry args={[5.2, 7.6]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.78} />
      </mesh>
      {/* degraus */}
      {[0, 1, 2].map((i) => (
        <mesh key={`step-${i}`} castShadow receiveShadow position={[0, 0.12 + i * 0.18, 6.4 - i * 0.55]}>
          <boxGeometry args={[11 - i * 0.9, 0.24, 1.4]} />
          <meshStandardMaterial color={STONE} roughness={0.55} metalness={0.05} />
        </mesh>
      ))}

      {/* ——— Corpo principal ——— */}
      <mesh castShadow receiveShadow position={[0, 5.6, -0.8]}>
        <boxGeometry args={[7.4, 11.2, 8.6]} />
        <meshStandardMaterial color={STONE} roughness={0.68} metalness={0.04} />
      </mesh>
      {/* telhado de duas águas */}
      <mesh castShadow position={[-1.92, 12.28, -0.8]} rotation={[0, 0, 0.6]}>
        <boxGeometry args={[4.7, 0.3, 9.3]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.18} />
      </mesh>
      <mesh castShadow position={[1.92, 12.28, -0.8]} rotation={[0, 0, -0.6]}>
        <boxGeometry args={[4.7, 0.3, 9.3]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.18} />
      </mesh>
      <mesh position={[0, 13.35, -0.8]}>
        <boxGeometry args={[0.28, 0.28, 9.5]} />
        <meshStandardMaterial color={GOLD_DARK} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* ——— Fachada ——— */}
      <mesh castShadow position={[0, 5.6, 3.55]}>
        <boxGeometry args={[7.6, 11.2, 0.4]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.62} />
      </mesh>
      {/* frontão triangular */}
      <mesh castShadow position={[0, 12.1, 3.58]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.24]}>
        <coneGeometry args={[5.6, 2.5, 4]} />
        <meshStandardMaterial color={STONE} roughness={0.6} />
      </mesh>
      {/* cornija */}
      <mesh position={[0, 10.95, 3.9]}>
        <boxGeometry args={[8.2, 0.3, 0.55]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.55} />
      </mesh>

      {/* ——— Portal em arco ——— */}
      <mesh position={[0, 2.5, 3.79]}>
        <boxGeometry args={[2.7, 4.6, 0.16]} />
        <meshStandardMaterial color="#1c1917" roughness={0.55} />
      </mesh>
      <mesh position={[0, 4.8, 3.79]}>
        <circleGeometry args={[1.35, 28, 0, Math.PI]} />
        <meshStandardMaterial color="#1c1917" roughness={0.55} />
      </mesh>
      {/* portas de madeira */}
      {[-0.68, 0.68].map((x) => (
        <mesh key={x} position={[x, 2.45, 3.88]}>
          <boxGeometry args={[1.28, 4.3, 0.08]} />
          <meshStandardMaterial color="#4a2c12" roughness={0.68} />
        </mesh>
      ))}
      {/* maçanetas douradas */}
      {[-0.18, 0.18].map((x) => (
        <mesh key={`handle-${x}`} position={[x, 2.3, 3.94]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.2} />
        </mesh>
      ))}
      {/* arco de pedra */}
      <mesh position={[0, 4.8, 3.82]} rotation={[0, 0, 0]}>
        <torusGeometry args={[1.5, 0.18, 10, 30, Math.PI]} />
        <meshStandardMaterial color={STONE} roughness={0.6} />
      </mesh>
      {[-1.5, 1.5].map((x) => (
        <mesh key={`portal-col-${x}`} castShadow position={[x, 2.55, 3.86]}>
          <cylinderGeometry args={[0.18, 0.22, 4.6, 12]} />
          <meshStandardMaterial color={STONE} roughness={0.58} />
        </mesh>
      ))}
      {/* brilho quente da porta à noite */}
      <mesh position={[0, 2.3, 3.95]}>
        <planeGeometry args={[2.1, 3.7]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={0.25 + night * 0.9}
          transparent
          opacity={0.14 + night * 0.16}
        />
      </mesh>

      {/* ——— Placa com o nome ——— */}
      <mesh position={[0, 6.2, 3.81]}>
        <planeGeometry args={[6.4, 1.5]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>

      {/* ——— Rosácea ——— */}
      <mesh position={[0, 8.65, 3.8]}>
        <circleGeometry args={[1.45, 40]} />
        <meshStandardMaterial
          map={rose}
          emissiveMap={rose}
          emissive="#fef3c7"
          emissiveIntensity={0.45 + night * 0.85}
          roughness={0.26}
          metalness={0.12}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 8.65, 3.82]}>
        <torusGeometry args={[1.57, 0.1, 10, 40]} />
        <meshStandardMaterial color={STONE} roughness={0.6} />
      </mesh>

      {/* ——— Vitrais laterais ——— */}
      {[-1, 1].flatMap((side) =>
        [-3.0, -0.4, 2.2].map((z) => (
          <LancetWindow
            key={`side-${side}-${z}`}
            position={[side * 3.72, 5.4, z]}
            rotation={side < 0 ? -Math.PI / 2 : Math.PI / 2}
            scale={0.7}
            texture={lancet}
            night={night}
          />
        ))
      )}

      {/* ——— Contrafortes ——— */}
      {[-1, 1].flatMap((side) =>
        [-3.1, 0.3].map((z) => (
          <mesh key={`but-${side}-${z}`} castShadow position={[side * 3.95, 2.5, z]}>
            <boxGeometry args={[0.55, 5, 0.7]} />
            <meshStandardMaterial color={STONE_DARK} roughness={0.7} />
          </mesh>
        ))
      )}

      {/* ——— Torre sineira ——— */}
      <group position={[-4.55, 0, 0.5]}>
        <mesh castShadow receiveShadow position={[0, 7, 0]}>
          <boxGeometry args={[2.6, 14, 2.6]} />
          <meshStandardMaterial color={STONE} roughness={0.66} />
        </mesh>
        {/* pilastras */}
        {[-1.36, 1.36].map((x) => (
          <mesh key={x} castShadow position={[x, 7, 1.34]}>
            <boxGeometry args={[0.24, 14, 0.18]} />
            <meshStandardMaterial color={STONE_DARK} roughness={0.62} />
          </mesh>
        ))}
        <mesh position={[0, 14.05, 0]}>
          <boxGeometry args={[3.1, 0.35, 3.1]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.6} />
        </mesh>
        {/* relógio */}
        <group position={[0, 11.4, 1.34]}>
          <mesh>
            <circleGeometry args={[0.72, 28]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <torusGeometry args={[0.74, 0.06, 8, 28]} />
            <meshStandardMaterial color={GOLD_DARK} metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.2, 0.03]}>
            <boxGeometry args={[0.05, 0.4, 0.02]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
          <mesh position={[0.18, -0.05, 0.03]} rotation={[0, 0, -0.6]}>
            <boxGeometry args={[0.05, 0.34, 0.02]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
        </group>
        {/* corpo do campanário */}
        <mesh castShadow position={[0, 15.55, 0]}>
          <boxGeometry args={[2.3, 2.7, 2.3]} />
          <meshStandardMaterial color="#e7e5e4" roughness={0.62} />
        </mesh>
        {/* aberturas em arco com sino */}
        {[
          { p: [0, 15.55, 1.17] as [number, number, number], r: 0 },
          { p: [0, 15.55, -1.17] as [number, number, number], r: Math.PI },
          { p: [1.17, 15.55, 0] as [number, number, number], r: Math.PI / 2 },
          { p: [-1.17, 15.55, 0] as [number, number, number], r: -Math.PI / 2 },
        ].map((open, i) => (
          <group key={i} position={open.p} rotation={[0, open.r, 0]}>
            <mesh>
              <planeGeometry args={[1.1, 2.0]} />
              <meshStandardMaterial color="#0f172a" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.35, 0.02]}>
              <sphereGeometry args={[0.18, 10, 8]} />
              <meshStandardMaterial color={GOLD_DARK} metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        ))}
        {/* coruchéu */}
        <mesh castShadow position={[0, 18.45, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[2.15, 3.5, 4]} />
          <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.25} />
        </mesh>
        {/* cruz da torre */}
        <group position={[0, 20.55, 0]}>
          <mesh>
            <boxGeometry args={[0.16, 2.0, 0.16]} />
            <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[1.05, 0.16, 0.16]} />
            <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.35} />
          </mesh>
        </group>
      </group>

      {/* ——— Cruz da fachada ——— */}
      <group position={[0, 13.65, 3.75]}>
        <mesh>
          <boxGeometry args={[0.16, 2.2, 0.16]} />
          <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[1.15, 0.16, 0.16]} />
          <meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.2} emissive={GOLD} emissiveIntensity={0.3} />
        </mesh>
      </group>

      {/* ——— Luz suave da entrada ——— */}
      <pointLight position={[0, 3.0, 6.0]} intensity={0.35 + night * 0.9} distance={16} color="#fbbf24" />

      {/* ——— Marcador flutuante ——— */}
      <sprite position={[0, 23.0, 0]} scale={[9.2, 2.3, 1]}>
        <spriteMaterial map={marker} transparent depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  );
}

/** Registo do plugin — os builders podem ser reutilizados por outros sistemas. */
export const divineForgePlugin = {
  id: 'divine-forge',
  name: 'Divine Forge — Objetos & Personagens de Alta Qualidade',
  description:
    'Plugin de alta qualidade para criar objetos e personagens 3D detalhados. Constrói a Igreja da Luz Divina, o santuário, o pastor automático e os fiéis.',
  version: '1.0.0',
  objects: {
    ChurchExterior,
    ChurchSanctuary,
    Pew,
    Altar,
    Pulpit,
    ForgeAngel,
    CandleRack,
    Chandelier,
    LancetWindow,
  },
  characters: {
    PreacherAgent,
    CongregationMember,
  },
};
