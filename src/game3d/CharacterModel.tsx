/**
 * CharacterModel — modelo de personagem partilhado do Blue World.
 *
 * O mesmo componente desenha o jogador, os outros cidadãos e (quando usado)
 * os NPCs. A aparência é determinística a partir do citizenId: duas pessoas
 * nunca têm o mesmo rosto, cabelo, corpo e cores por acaso.
 *
 * Poses suportadas:
 *  • idle (respiração suave)
 *  • andar / correr (pernas e braços articulados)
 *  • sentado (cadeiras, sofás e bancos)
 */
import React, { useMemo, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { characterPlugin, type CharacterStyle, type HairStyle } from './characterPlugin';

export type CharacterMotion = {
  moving: boolean;
  sprint: boolean;
  seated: boolean;
  /** Em conversa: fica parado e respira de forma mais visível. */
  talking?: boolean;
};

export type CharacterOutfit = {
  topColor?: string;
  topEmissive?: string | null;
  bottomColor?: string;
  shoeColor?: string;
  hatColor?: string | null;
  hatEmissive?: string | null;
  glassesColor?: string | null;
  glassesEmissive?: string | null;
};

type Props = {
  seed: string;
  name?: string;
  style?: CharacterStyle | null;
  outfit?: CharacterOutfit;
  motionRef?: React.MutableRefObject<CharacterMotion>;
  scale?: number;
  /** mostra a aura azul de presença (jogador local) */
  aura?: boolean;
};

const IDLE_MOTION: CharacterMotion = { moving: false, sprint: false, seated: false };

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length) % arr.length];

type Face = {
  eyeSpacing: number;
  eyeSize: number;
  iris: string;
  browTilt: number;
  noseSize: number;
  mouthWidth: number;
  mouthColor: string;
  faceWidth: number;
  jaw: number;
  freckles: boolean;
  beard: boolean;
};

const IRISES = ['#1e293b', '#3f6212', '#7c2d12', '#0ea5e9', '#4c1d95', '#0f766e'];
const MOUTHS = ['#7c2d12', '#9f1239', '#b45309', '#be123c'];

function faceFor(seed: string): Face {
  const r = rng(hashSeed(`${seed}:face`));
  return {
    eyeSpacing: 0.085 + r() * 0.035,
    eyeSize: 0.052 + r() * 0.018,
    iris: pick(r, IRISES),
    browTilt: (r() - 0.5) * 0.32,
    noseSize: 0.034 + r() * 0.018,
    mouthWidth: 0.1 + r() * 0.075,
    mouthColor: pick(r, MOUTHS),
    faceWidth: 0.94 + r() * 0.13,
    jaw: 0.9 + r() * 0.18,
    freckles: r() > 0.72,
    beard: r() > 0.78,
  };
}

/** Hook: aparência local = estilo guardado (se for do mesmo cidadão) + base determinística. */
export function useLocalCharacterStyle(seed: string): CharacterStyle {
  const saved = useSyncExternalStore(
    (cb) => characterPlugin.subscribe(cb),
    () => characterPlugin.getSnapshot(),
    () => null
  );

  return useMemo(() => {
    const base = characterPlugin.generate(seed);
    if (!saved) return base;
    if (saved.seed !== seed) return base;
    return { ...base, ...saved, faceSeed: saved.faceSeed || base.faceSeed };
  }, [seed, saved]);
}

function Hair({ style, color }: { style: HairStyle; color: string }) {
  const mat = <meshStandardMaterial color={color} roughness={0.86} />;

  switch (style) {
    case 'calvo':
      return (
        <mesh castShadow position={[0, 1.17, -0.02]} scale={[0.99, 1.01, 0.99]}>
          <sphereGeometry args={[0.325, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.18]} />
          <meshStandardMaterial color={color} roughness={0.4} metalness={0.1} />
        </mesh>
      );
    case 'longo':
      return (
        <group>
          <mesh castShadow position={[0, 1.28, -0.02]}>
            <sphereGeometry args={[0.3, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.7]} />
            {mat}
          </mesh>
          <mesh castShadow position={[0, 0.98, -0.22]} scale={[0.85, 1.55, 0.55]}>
            <sphereGeometry args={[0.28, 14, 12]} />
            {mat}
          </mesh>
        </group>
      );
    case 'rabo':
      return (
        <group>
          <mesh castShadow position={[0, 1.28, -0.02]}>
            <sphereGeometry args={[0.3, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
            {mat}
          </mesh>
          <mesh castShadow position={[0, 1.08, -0.36]} rotation={[0.55, 0, 0]} scale={[0.6, 1.4, 0.6]}>
            <capsuleGeometry args={[0.11, 0.38, 6, 10]} />
            {mat}
          </mesh>
        </group>
      );
    case 'afro':
      return (
        <mesh castShadow position={[0, 1.33, -0.02]} scale={[1.18, 1.05, 1.12]}>
          <sphereGeometry args={[0.31, 18, 14]} />
          {mat}
        </mesh>
      );
    case 'moicano':
      return (
        <group>
          <mesh castShadow position={[0, 1.29, 0.02]} scale={[0.28, 0.65, 1.0]}>
            <sphereGeometry args={[0.32, 14, 12]} />
            {mat}
          </mesh>
          <mesh castShadow position={[0, 1.34, 0.02]} scale={[0.18, 0.55, 0.9]}>
            <boxGeometry args={[0.22, 0.42, 0.5]} />
            {mat}
          </mesh>
        </group>
      );
    default:
      return (
        <group>
          <mesh castShadow position={[0, 1.28, -0.02]}>
            <sphereGeometry args={[0.3, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
            {mat}
          </mesh>
          <mesh castShadow position={[0, 1.14, 0.17]} scale={[1, 0.4, 0.5]}>
            <sphereGeometry args={[0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            {mat}
          </mesh>
        </group>
      );
  }
}

function Glasses({ color, emissive }: { color: string; emissive?: string | null }) {
  return (
    <group position={[0, 1.16, 0.3]}>
      {[-0.1, 0.1].map((gx, k) => (
        <group key={k} position={[gx, 0, 0]}>
          <mesh>
            <torusGeometry args={[0.062, 0.015, 8, 16]} />
            <meshStandardMaterial color={color} metalness={0.75} roughness={0.25} emissive={emissive || '#000'} emissiveIntensity={emissive ? 0.5 : 0} />
          </mesh>
          <mesh position={[0, 0, -0.012]}>
            <circleGeometry args={[0.055, 14]} />
            <meshStandardMaterial
              color={emissive || '#0f172a'}
              transparent
              opacity={emissive ? 0.42 : 0.24}
              emissive={emissive || '#000'}
              emissiveIntensity={emissive ? 0.55 : 0}
            />
          </mesh>
        </group>
      ))}
      <mesh>
        <boxGeometry args={[0.05, 0.014, 0.014]} />
        <meshStandardMaterial color={color} metalness={0.75} roughness={0.25} />
      </mesh>
      {[-0.16, 0.16].map((tx, k) => (
        <mesh key={`t${k}`} position={[tx, 0.01, -0.03]} rotation={[0, 0, tx > 0 ? -0.3 : 0.3]}>
          <boxGeometry args={[0.02, 0.012, 0.12]} />
          <meshStandardMaterial color={color} metalness={0.75} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

function Cap({ color, emissive }: { color: string; emissive?: string | null }) {
  return (
    <group position={[0, 1.38, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.28, 0.29, 0.14, 16]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.4} emissive={emissive || '#000'} emissiveIntensity={emissive ? 0.5 : 0} />
      </mesh>
      <mesh castShadow position={[0, -0.06, 0.16]}>
        <boxGeometry args={[0.5, 0.035, 0.38]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function CharacterModel({
  seed,
  name,
  style: styleProp,
  outfit,
  motionRef,
  scale = 0.56,
  aura = false,
}: Props) {
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const chest = useRef<THREE.Mesh>(null!);
  const mouth = useRef<THREE.Mesh>(null!);
  const hipL = useRef<THREE.Group>(null!);
  const hipR = useRef<THREE.Group>(null!);
  const kneeL = useRef<THREE.Group>(null!);
  const kneeR = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const elbowL = useRef<THREE.Group>(null!);
  const elbowR = useRef<THREE.Group>(null!);

  const walk = useRef(0);
  const run = useRef(0);
  const sit = useRef(0);
  const talk = useRef(0);
  const phase = useRef(0);

  const style = useMemo<CharacterStyle>(() => {
    const base = characterPlugin.generate(seed, name);
    return styleProp ? { ...base, ...styleProp } : base;
  }, [seed, name, styleProp]);

  const face = useMemo(() => faceFor(style.faceSeed || style.seed), [style.faceSeed, style.seed]);

  const topColor = outfit?.topColor || style.top;
  const topEmissive = outfit?.topEmissive || null;
  const bottomColor = outfit?.bottomColor || style.bottom;
  const shoeColor = outfit?.shoeColor || style.shoes;
  const hatColor = outfit?.hatColor || (style.accessory === 'bone' ? '#0ea5e9' : null);
  const hatEmissive = outfit?.hatEmissive || null;
  const glassesColor = outfit?.glassesColor || (style.accessory === 'oculos' ? '#1e293b' : null);
  const glassesEmissive = outfit?.glassesEmissive || null;

  const skin = style.skin;
  const skinDark = useMemo(() => {
    const c = new THREE.Color(skin);
    c.multiplyScalar(0.86);
    return `#${c.getHexString()}`;
  }, [skin]);

  const build = style.build;
  const height = style.height;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const motion = motionRef?.current || IDLE_MOTION;

    walk.current = THREE.MathUtils.lerp(walk.current, motion.moving && !motion.seated ? 1 : 0, Math.min(1, dt * 10));
    run.current = THREE.MathUtils.lerp(run.current, motion.sprint && motion.moving && !motion.seated ? 1 : 0, Math.min(1, dt * 8));
    sit.current = THREE.MathUtils.lerp(sit.current, motion.seated ? 1 : 0, Math.min(1, dt * 11));
    talk.current = THREE.MathUtils.lerp(
      talk.current,
      motion.talking && !motion.moving && !motion.seated ? 1 : 0,
      Math.min(1, dt * 6)
    );

    if (walk.current > 0.02) {
      phase.current += dt * (7.2 + run.current * 6.2) * (0.65 + walk.current * 0.35);
    }

    const stride = Math.sin(phase.current) * (0.55 + run.current * 0.32) * walk.current;
    const sitAmount = sit.current;
    const standAmount = 1 - sitAmount;
    const t = state.clock.elapsedTime;
    const breath = Math.sin(t * (1.9 + talk.current * 1.1));

    if (hipL.current) hipL.current.rotation.x = stride * standAmount - 1.35 * sitAmount;
    if (hipR.current) hipR.current.rotation.x = -stride * standAmount - 1.35 * sitAmount;
    if (kneeL.current) kneeL.current.rotation.x = Math.max(0, stride) * 1.15 * standAmount + 0.05 + 1.42 * sitAmount;
    if (kneeR.current) kneeR.current.rotation.x = Math.max(0, -stride) * 1.15 * standAmount + 0.05 + 1.42 * sitAmount;

    if (armL.current) armL.current.rotation.x = -stride * (0.85 + run.current * 0.35) * standAmount + 0.12 * sitAmount;
    if (armR.current) armR.current.rotation.x = stride * (0.85 + run.current * 0.35) * standAmount + 0.12 * sitAmount;
    if (armL.current) armL.current.rotation.z = -0.06 - run.current * 0.14 - Math.abs(stride) * 0.06 - breath * talk.current * 0.03;
    if (armR.current) armR.current.rotation.z = 0.06 + run.current * 0.14 + Math.abs(stride) * 0.06 + breath * talk.current * 0.03;
    if (elbowL.current) elbowL.current.rotation.x = -0.3 - run.current * 0.95 - Math.abs(stride) * 0.28 - sitAmount * 0.35;
    if (elbowR.current) elbowR.current.rotation.x = -0.3 - run.current * 0.95 - Math.abs(stride) * 0.28 - sitAmount * 0.35;

    // Respiração: suave em idle, mais profunda e ritmada durante a conversa.
    const idleBob = breath * (0.012 + talk.current * 0.035) * (1 - walk.current);
    const walkBob = Math.abs(Math.sin(phase.current)) * (0.05 + run.current * 0.04) * walk.current;
    const sway = Math.sin(phase.current) * 0.04 * walk.current;
    if (body.current) {
      body.current.position.y = 0.2 - sitAmount * 0.3 + idleBob + walkBob;
      // Inclinação para a frente ao correr e balanço lateral ao andar.
      body.current.rotation.z = sway;
      body.current.rotation.x =
        run.current * (0.1 + Math.abs(Math.sin(phase.current)) * 0.08) * standAmount +
        breath * talk.current * 0.022;
    }
    if (chest.current) {
      const expand = 1 + breath * talk.current * 0.055;
      chest.current.scale.set(
        build * expand,
        1 + breath * talk.current * 0.08,
        build * expand
      );
    }
    if (head.current) {
      head.current.rotation.y =
        Math.sin(t * 0.55) * 0.07 * (1 - walk.current) * (1 - talk.current);
      // Contrarresto do bob — a cabeça mantém-se estável enquanto o corpo salta.
      head.current.rotation.x =
        -run.current * 0.06 +
        sitAmount * 0.04 -
        walkBob * 0.5 +
        breath * talk.current * 0.018;
    }
    if (mouth.current) {
      mouth.current.scale.y = 1 + Math.abs(Math.sin(t * 8.5)) * talk.current * 0.9;
    }
  });

  return (
    <group scale={[scale * height, scale * height, scale * height]}>
      {aura && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.775, 0]}>
          <circleGeometry args={[0.82, 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.2} />
        </mesh>
      )}

      <group ref={body} position={[0, 0.2, 0]}>
        {/* ——— Tronco ——— */}
        <mesh ref={chest} castShadow position={[0, 0.05, 0]} scale={[build, 1, build]}>
          <capsuleGeometry args={[0.36, 0.52, 8, 18]} />
          <meshStandardMaterial
            color={topColor}
            metalness={0.24}
            roughness={0.42}
            emissive={topEmissive || '#000'}
            emissiveIntensity={topEmissive ? 0.35 : 0}
          />
        </mesh>
        <mesh castShadow position={[-0.38 * build, 0.5, 0]} scale={[build, 1, build]}>
          <sphereGeometry args={[0.15, 14, 12]} />
          <meshStandardMaterial color={topColor} roughness={0.45} />
        </mesh>
        <mesh castShadow position={[0.38 * build, 0.5, 0]} scale={[build, 1, build]}>
          <sphereGeometry args={[0.15, 14, 12]} />
          <meshStandardMaterial color={topColor} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.69, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.155, 0.042, 8, 22]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.56, 0]}>
          <cylinderGeometry args={[0.385 * build, 0.385 * build, 0.09, 18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh position={[0, -0.56, 0.375 * build]}>
          <boxGeometry args={[0.12, 0.09, 0.03]} />
          <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.3} />
        </mesh>

        {/* ——— Pescoço e cabeça ——— */}
        <mesh castShadow position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.13, 0.15, 0.22, 12]} />
          <meshStandardMaterial color={skinDark} roughness={0.6} />
        </mesh>

        <group ref={head}>
          <mesh castShadow position={[0, 1.12, 0]} scale={[face.faceWidth, 1.02, face.jaw]}>
            <sphereGeometry args={[0.32, 24, 18]} />
            <meshStandardMaterial color={skin} roughness={0.55} />
          </mesh>
          {/* queixo */}
          <mesh castShadow position={[0, 0.97, 0.1]} scale={[face.faceWidth * 0.7, 0.55, 0.7]}>
            <sphereGeometry args={[0.24, 16, 12]} />
            <meshStandardMaterial color={skin} roughness={0.58} />
          </mesh>
          {/* orelhas */}
          <mesh position={[-0.31 * face.faceWidth, 1.12, 0]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color={skinDark} roughness={0.6} />
          </mesh>
          <mesh position={[0.31 * face.faceWidth, 1.12, 0]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color={skinDark} roughness={0.6} />
          </mesh>

          {/* olhos */}
          {[-1, 1].map((side) => (
            <group key={side} position={[side * face.eyeSpacing, 1.16, 0.285]}>
              <mesh>
                <sphereGeometry args={[face.eyeSize, 12, 10]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.32} />
              </mesh>
              <mesh position={[0, 0, face.eyeSize * 0.62]}>
                <sphereGeometry args={[face.eyeSize * 0.5, 10, 8]} />
                <meshStandardMaterial color={face.iris} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0, face.eyeSize * 0.9]}>
                <sphereGeometry args={[face.eyeSize * 0.22, 8, 6]} />
                <meshBasicMaterial color="#020617" />
              </mesh>
            </group>
          ))}
          {/* sobrancelhas */}
          {[-1, 1].map((side) => (
            <mesh key={`brow-${side}`} position={[side * face.eyeSpacing, 1.255, 0.295]} rotation={[0, 0, side * face.browTilt]}>
              <boxGeometry args={[0.105, 0.022, 0.02]} />
              <meshBasicMaterial color={style.hair} />
            </mesh>
          ))}
          {/* nariz */}
          <mesh position={[0, 1.095, 0.315]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[face.noseSize, face.noseSize * 2.2, 7]} />
            <meshStandardMaterial color={skinDark} roughness={0.6} />
          </mesh>
          {/* boca */}
          <mesh ref={mouth} position={[0, 1.015, 0.3]} rotation={[0.15, 0, 0]}>
            <boxGeometry args={[face.mouthWidth, 0.024, 0.02]} />
            <meshBasicMaterial color={face.mouthColor} />
          </mesh>
          <mesh position={[0, 1.035, 0.297]} rotation={[0.15, 0, 0]}>
            <boxGeometry args={[face.mouthWidth * 0.85, 0.012, 0.012]} />
            <meshBasicMaterial color={skinDark} />
          </mesh>

          {face.freckles && (
            <group>
              {[-1, 1].map((side) =>
                [0, 1, 2].map((i) => (
                  <mesh key={`${side}-${i}`} position={[side * (0.14 + i * 0.035), 1.1 + (i % 2) * 0.022, 0.292]}>
                    <sphereGeometry args={[0.008, 6, 4]} />
                    <meshBasicMaterial color="#8d5524" />
                  </mesh>
                ))
              )}
            </group>
          )}

          {face.beard && (
            <mesh castShadow position={[0, 0.94, 0.14]} scale={[face.faceWidth * 0.88, 0.65, 0.62]}>
              <sphereGeometry args={[0.25, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
              <meshStandardMaterial color={style.hair} roughness={0.9} transparent opacity={0.9} />
            </mesh>
          )}

          <Hair style={style.hairStyle} color={style.hair} />

          {glassesColor && <Glasses color={glassesColor} emissive={glassesEmissive} />}
          {hatColor && <Cap color={hatColor} emissive={hatEmissive} />}

          {style.accessory === 'brincos' && (
            <>
              <mesh position={[-0.31 * face.faceWidth, 1.06, 0.01]}>
                <sphereGeometry args={[0.025, 8, 6]} />
                <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh position={[0.31 * face.faceWidth, 1.06, 0.01]}>
                <sphereGeometry args={[0.025, 8, 6]} />
                <meshStandardMaterial color="#facc15" metalness={0.9} roughness={0.2} />
              </mesh>
            </>
          )}
        </group>

        {style.accessory === 'mochila' && (
          <mesh castShadow position={[0, 0.12, -0.36]} scale={[0.72, 0.9, 0.45]}>
            <boxGeometry args={[0.55, 0.7, 0.36]} />
            <meshStandardMaterial color="#1e293b" roughness={0.7} />
          </mesh>
        )}

        {/* ——— Braços articulados ——— */}
        <group ref={armL} position={[-0.52 * build, 0.52, 0]}>
          <mesh castShadow position={[0, -0.25, 0]}>
            <capsuleGeometry args={[0.1, 0.42, 6, 10]} />
            <meshStandardMaterial color={topColor} roughness={0.45} />
          </mesh>
          <group ref={elbowL} position={[0, -0.5, 0]}>
            <mesh castShadow position={[0, -0.2, 0]}>
              <capsuleGeometry args={[0.085, 0.32, 6, 10]} />
              <meshStandardMaterial color={skin} roughness={0.55} />
            </mesh>
            <mesh castShadow position={[0, -0.42, 0]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshStandardMaterial color={skin} roughness={0.55} />
            </mesh>
          </group>
        </group>
        <group ref={armR} position={[0.52 * build, 0.52, 0]}>
          <mesh castShadow position={[0, -0.25, 0]}>
            <capsuleGeometry args={[0.1, 0.42, 6, 10]} />
            <meshStandardMaterial color={topColor} roughness={0.45} />
          </mesh>
          <group ref={elbowR} position={[0, -0.5, 0]}>
            <mesh castShadow position={[0, -0.2, 0]}>
              <capsuleGeometry args={[0.085, 0.32, 6, 10]} />
              <meshStandardMaterial color={skin} roughness={0.55} />
            </mesh>
            <mesh castShadow position={[0, -0.42, 0]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshStandardMaterial color={skin} roughness={0.55} />
            </mesh>
          </group>
        </group>

        {/* ——— Pernas articuladas ——— */}
        <group ref={hipL} position={[-0.18 * build, -0.48, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[0.12, 0.42, 6, 10]} />
            <meshStandardMaterial color={bottomColor} roughness={0.55} />
          </mesh>
          <group ref={kneeL} position={[0, -0.56, 0]}>
            <mesh castShadow position={[0, -0.26, 0]}>
              <capsuleGeometry args={[0.11, 0.38, 6, 10]} />
              <meshStandardMaterial color={bottomColor} roughness={0.55} />
            </mesh>
            <mesh castShadow position={[0, -0.55, 0.08]}>
              <boxGeometry args={[0.26, 0.16, 0.46]} />
              <meshStandardMaterial color={shoeColor} metalness={0.35} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.64, 0.08]}>
              <boxGeometry args={[0.27, 0.04, 0.48]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>
        </group>
        <group ref={hipR} position={[0.18 * build, -0.48, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[0.12, 0.42, 6, 10]} />
            <meshStandardMaterial color={bottomColor} roughness={0.55} />
          </mesh>
          <group ref={kneeR} position={[0, -0.56, 0]}>
            <mesh castShadow position={[0, -0.26, 0]}>
              <capsuleGeometry args={[0.11, 0.38, 6, 10]} />
              <meshStandardMaterial color={bottomColor} roughness={0.55} />
            </mesh>
            <mesh castShadow position={[0, -0.55, 0.08]}>
              <boxGeometry args={[0.26, 0.16, 0.46]} />
              <meshStandardMaterial color={shoeColor} metalness={0.35} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.64, 0.08]}>
              <boxGeometry args={[0.27, 0.04, 0.48]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
