/**
 * NpcAvatar — avatar leve mas detalhado para os habitantes do Blue World.
 *
 * O CharacterModel completo (jogador/outros cidadãos) tem dezenas de malhas.
 * Multiplicado por 40+ NPCs seria pesado em telemóveis. Este avatar:
 *  • gera um rosto e um guarda-roupa únicos a partir de uma seed;
 *  • junta as peças estáticas numa única geometria com cores por vértice;
 *  • mantém apenas 7 malhas animáveis (corpo, 2 braços, 2 coxas, 2 canelas);
 *  • partilha um único material entre todos os NPCs.
 *
 * O resultado são NPCs com rosto, cabelo, óculos, boné, casaco, gravata,
 * avental, mochila, telemóvel e sapatos diferentes — sem o custo do modelo
 * completo do jogador.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type NpcVariant =
  | 'casual'
  | 'business'
  | 'worker'
  | 'chef'
  | 'elegant'
  | 'student'
  | 'taxi';

export type NpcAvatarProps = {
  seed: string;
  skin: string;
  hair: string;
  shirt: string;
  variant?: NpcVariant;
  glasses?: boolean;
  cap?: boolean;
  height?: number;
  build?: number;
  scale?: number;
  /** desfasamento da animação para os NPCs não andarem todos ao mesmo tempo */
  phase?: number;
  moving?: boolean;
  phone?: boolean;
  bag?: boolean;
};

// ——— Material único partilhado por todos os NPCs ———
const NPC_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.6,
  metalness: 0.06,
});

// ——— Geometrias base reutilizadas (clonadas ao construir cada avatar) ———
const G = {
  head: new THREE.SphereGeometry(0.18, 16, 12),
  ear: new THREE.SphereGeometry(0.052, 8, 6),
  eye: new THREE.SphereGeometry(0.031, 10, 8),
  iris: new THREE.SphereGeometry(0.016, 8, 6),
  pupil: new THREE.SphereGeometry(0.0075, 6, 5),
  brow: new THREE.BoxGeometry(0.082, 0.016, 0.016),
  nose: new THREE.ConeGeometry(0.031, 0.07, 6),
  mouth: new THREE.BoxGeometry(0.085, 0.017, 0.014),
  torso: new THREE.CapsuleGeometry(0.23, 0.46, 4, 12),
  shoulder: new THREE.SphereGeometry(0.115, 10, 8),
  neck: new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10),
  upperArm: new THREE.CapsuleGeometry(0.07, 0.24, 3, 8),
  forearm: new THREE.CapsuleGeometry(0.062, 0.22, 3, 8),
  hand: new THREE.SphereGeometry(0.072, 8, 6),
  thigh: new THREE.CapsuleGeometry(0.098, 0.28, 3, 8),
  shin: new THREE.CapsuleGeometry(0.082, 0.28, 3, 8),
  shoe: new THREE.BoxGeometry(0.17, 0.105, 0.33),
  panel: new THREE.BoxGeometry(1, 1, 1),
  hairCap: new THREE.SphereGeometry(0.186, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
  hairLong: new THREE.SphereGeometry(0.17, 12, 10),
  bun: new THREE.SphereGeometry(0.075, 10, 8),
  afro: new THREE.SphereGeometry(0.225, 14, 11),
  mohawk: new THREE.BoxGeometry(0.07, 0.2, 0.32),
  capCrown: new THREE.CylinderGeometry(0.188, 0.2, 0.095, 12),
  capBrim: new THREE.BoxGeometry(0.28, 0.025, 0.17),
  glassesRing: new THREE.TorusGeometry(0.052, 0.009, 6, 12),
  skirt: new THREE.CylinderGeometry(0.2, 0.32, 0.36, 10),
  phone: new THREE.BoxGeometry(0.055, 0.105, 0.016),
  bag: new THREE.BoxGeometry(0.26, 0.34, 0.14),
  beard: new THREE.SphereGeometry(0.181, 12, 9, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
};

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

const PANTS = ['#1e293b', '#334155', '#3f3f46', '#1e3a5f', '#4c1d95', '#292524'];
const SHOES = ['#0f172a', '#1c1917', '#e2e8f0', '#7c2d12', '#334155'];
const ACCENTS = ['#0ea5e9', '#f59e0b', '#ef4444', '#a855f7', '#10b981', '#f472b6'];

type Look = {
  height: number;
  build: number;
  faceWidth: number;
  jaw: number;
  eyeSpacing: number;
  browTilt: number;
  mouthWidth: number;
  iris: string;
  mouth: string;
  hairStyle: 'curto' | 'longo' | 'rabo' | 'afro' | 'moicano' | 'calvo' | 'ondulado';
  beard: boolean;
  variant: NpcVariant;
  pants: string;
  shoes: string;
  accent: string;
  skinDark: string;
  hairDark: string;
  shirtDark: string;
  bag: boolean;
  phone: boolean;
};

function resolveLook(props: NpcAvatarProps): Look {
  const r = rng(hashSeed(`${props.seed}:npc`));
  const variant = props.variant || 'casual';
  const skinDark = new THREE.Color(props.skin).multiplyScalar(0.84).getStyle();
  const hairDark = new THREE.Color(props.hair).multiplyScalar(0.78).getStyle();
  const shirtDark = new THREE.Color(props.shirt).multiplyScalar(0.62).getStyle();

  return {
    height: props.height ?? 0.96 + r() * 0.08,
    build: props.build ?? 0.95 + r() * 0.1,
    faceWidth: 0.94 + r() * 0.12,
    jaw: 0.9 + r() * 0.16,
    eyeSpacing: 0.064 + r() * 0.018,
    browTilt: (r() - 0.5) * 0.3,
    mouthWidth: 0.075 + r() * 0.03,
    iris: pick(r, ['#1e293b', '#3f6212', '#7c2d12', '#0ea5e9', '#4c1d95', '#0f766e']),
    mouth: pick(r, ['#7c2d12', '#9f1239', '#b45309', '#be123c']),
    hairStyle: pick(r, ['curto', 'longo', 'rabo', 'afro', 'moicano', 'calvo', 'ondulado'] as const),
    beard: r() > 0.82,
    variant,
    pants: pick(r, PANTS),
    shoes: pick(r, SHOES),
    accent: pick(r, ACCENTS),
    skinDark,
    hairDark,
    shirtDark,
    bag: props.bag ?? (variant === 'student' || variant === 'casual' ? r() > 0.62 : false),
    phone: props.phone ?? (variant === 'student' || variant === 'business' ? r() > 0.7 : false),
  };
}

/** Junta peças com cor por vértice numa única geometria. */
function buildMerged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged || new THREE.BufferGeometry();
}

/** Clona uma geometria, aplica transformação e pinta todos os vértices. */
function piece(
  geo: THREE.BufferGeometry,
  color: string,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const g = geo.clone();
  const matrix = new THREE.Matrix4();
  matrix.compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2])
  );
  g.applyMatrix4(matrix);

  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function buildBody(look: Look, props: NpcAvatarProps): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  const add = (
    geo: THREE.BufferGeometry,
    color: string,
    pos?: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number]
  ) => p.push(piece(geo, color, pos, rot, scale));

  const shirt = props.shirt;
  const skin = props.skin;
  const hair = props.hair;
  const dark = look.shirtDark;

  // ——— Tronco / roupa ———
  add(G.torso, shirt, [0, 1.14, 0], [0, 0, 0], [look.build, 1, look.build]);
  add(G.shoulder, shirt, [-0.29 * look.build, 1.36, 0]);
  add(G.shoulder, shirt, [0.29 * look.build, 1.36, 0]);

  // gola
  add(G.panel, dark, [0, 1.44, 0.1], [0.18, 0, 0], [0.3, 0.05, 0.2]);

  // casaco/blazer
  if (look.variant === 'business' || look.variant === 'taxi' || look.variant === 'elegant') {
    add(G.panel, dark, [-0.12 * look.build, 1.14, 0.19], [0, 0.08, 0.02], [0.16, 0.56, 0.045]);
    add(G.panel, dark, [0.12 * look.build, 1.14, 0.19], [0, -0.08, -0.02], [0.16, 0.56, 0.045]);
    add(G.panel, dark, [0, 1.14, -0.2], [0, 0, 0], [0.4, 0.56, 0.04]);
    // gravata
    if (look.variant !== 'elegant') {
      add(G.panel, look.accent, [0, 1.25, 0.215], [0, 0, 0], [0.05, 0.26, 0.018]);
      add(G.panel, look.accent, [0, 1.4, 0.215], [0, 0, 0], [0.075, 0.07, 0.022]);
    }
  }

  // avental de chef
  if (look.variant === 'chef') {
    add(G.panel, '#f8fafc', [0, 1.06, 0.215], [0, 0, 0], [0.36, 0.6, 0.02]);
    add(G.panel, '#f8fafc', [0, 1.36, 0.2], [0, 0, 0], [0.26, 0.16, 0.02]);
    add(G.panel, '#dc2626', [0, 1.43, 0.21], [0, 0, 0], [0.16, 0.05, 0.02]);
  }

  // colete de alta visibilidade
  if (look.variant === 'worker' || look.variant === 'taxi') {
    const vest = look.variant === 'worker' ? '#d9f99d' : '#fef08a';
    add(G.panel, vest, [-0.13 * look.build, 1.13, 0.2], [0, 0.06, 0], [0.14, 0.5, 0.03]);
    add(G.panel, vest, [0.13 * look.build, 1.13, 0.2], [0, -0.06, 0], [0.14, 0.5, 0.03]);
    add(G.panel, vest, [0, 1.13, -0.2], [0, 0, 0], [0.34, 0.5, 0.03]);
    if (look.variant === 'worker') {
      add(G.panel, '#e2e8f0', [-0.13 * look.build, 1.2, 0.22], [0, 0, 0], [0.11, 0.05, 0.012]);
      add(G.panel, '#e2e8f0', [0.13 * look.build, 1.2, 0.22], [0, 0, 0], [0.11, 0.05, 0.012]);
    }
  }

  // capuz de casual
  if (look.variant === 'casual') {
    add(G.hairLong, dark, [0, 1.46, -0.12], [0, 0, 0], [0.8, 0.45, 0.55]);
  }

  // cinto
  add(new THREE.CylinderGeometry(0.245 * look.build, 0.245 * look.build, 0.06, 12), '#0f172a', [0, 0.9, 0]);

  // ——— Pescoço e cabeça ———
  add(G.neck, look.skinDark, [0, 1.49, 0]);
  add(G.head, skin, [0, 1.64, 0], [0, 0, 0], [look.faceWidth, 1.02, look.jaw]);
  add(G.ear, look.skinDark, [-0.183 * look.faceWidth, 1.64, 0]);
  add(G.ear, look.skinDark, [0.183 * look.faceWidth, 1.64, 0]);

  // olhos
  [-1, 1].forEach((side) => {
    add(G.eye, '#f8fafc', [side * look.eyeSpacing, 1.665, 0.166], [0, 0, 0], [1, 0.86, 0.7]);
    add(G.iris, look.iris, [side * look.eyeSpacing, 1.665, 0.187], [0, 0, 0], [1, 0.9, 0.55]);
    add(G.pupil, '#020617', [side * look.eyeSpacing, 1.665, 0.196], [0, 0, 0], [1, 0.9, 0.5]);
    add(G.brow, hair, [side * look.eyeSpacing, 1.718, 0.17], [0, 0, side * look.browTilt]);
  });

  // nariz e boca
  add(G.nose, look.skinDark, [0, 1.615, 0.19], [Math.PI / 2, 0, 0]);
  add(G.mouth, look.mouth, [0, 1.555, 0.181]);
  add(G.panel, look.skinDark, [0, 1.567, 0.18], [0, 0, 0], [look.mouthWidth * 0.8, 0.006, 0.008]);

  // barba
  if (look.beard) {
    add(G.beard, hair, [0, 1.64, 0], [0, 0, 0], [look.faceWidth * 1.02, 1.02, look.jaw * 1.02]);
  }

  // ——— Cabelo ———
  const hairStyle = props.cap ? 'curto' : look.hairStyle;
  switch (hairStyle) {
    case 'longo':
      add(G.hairCap, hair, [0, 1.65, -0.01], [0, 0, 0], [1.02, 1.02, 1.02]);
      add(G.hairLong, hair, [0, 1.55, -0.1], [0, 0, 0], [1.0, 1.35, 0.7]);
      break;
    case 'rabo':
      add(G.hairCap, hair, [0, 1.65, -0.01]);
      add(G.bun, hair, [0, 1.63, -0.2], [0, 0, 0], [0.9, 1.2, 0.9]);
      break;
    case 'afro':
      add(G.afro, hair, [0, 1.7, -0.01], [0, 0, 0], [1.02, 0.92, 1.0]);
      break;
    case 'moicano':
      add(G.hairCap, hair, [0, 1.65, -0.01], [0, 0, 0], [0.98, 0.98, 0.98]);
      add(G.mohawk, hair, [0, 1.79, 0], [0, 0, 0], [1, 1, 1]);
      break;
    case 'calvo':
      break;
    case 'ondulado':
      add(G.hairCap, hair, [0, 1.65, -0.01], [0, 0, 0], [1.03, 1.02, 1.03]);
      add(G.hairLong, hair, [-0.14, 1.62, -0.02], [0, 0, 0.2], [0.55, 0.7, 0.8]);
      add(G.hairLong, hair, [0.14, 1.62, -0.02], [0, 0, -0.2], [0.55, 0.7, 0.8]);
      break;
    default:
      add(G.hairCap, hair, [0, 1.65, -0.01]);
      add(G.hairLong, hair, [0, 1.66, -0.08], [0, 0, 0], [0.9, 0.5, 0.65]);
      break;
  }

  // ——— Óculos ———
  if (props.glasses) {
    [-1, 1].forEach((side) => {
      add(G.glassesRing, '#111827', [side * 0.068, 1.665, 0.2], [0, 0, 0], [1, 0.82, 1]);
    });
    add(G.panel, '#111827', [0, 1.665, 0.205], [0, 0, 0], [0.035, 0.012, 0.012]);
    add(G.panel, '#111827', [-0.135, 1.665, 0.18], [0, 0, 0], [0.055, 0.01, 0.012]);
    add(G.panel, '#111827', [0.135, 1.665, 0.18], [0, 0, 0], [0.055, 0.01, 0.012]);
  }

  // ——— Boné / chapéu ———
  if (props.cap || look.variant === 'worker' || look.variant === 'taxi') {
    const capColor = look.variant === 'taxi' ? '#facc15' : look.variant === 'worker' ? '#f97316' : look.accent;
    add(G.capCrown, capColor, [0, 1.79, 0]);
    add(G.capBrim, capColor, [0, 1.745, 0.15], [0.08, 0, 0]);
  } else if (look.variant === 'chef') {
    add(new THREE.CylinderGeometry(0.16, 0.17, 0.2, 12), '#f8fafc', [0, 1.91, 0]);
  } else if (look.variant === 'elegant') {
    add(new THREE.CylinderGeometry(0.16, 0.19, 0.08, 12), look.accent, [0, 1.8, 0]);
    add(G.panel, look.accent, [0, 1.77, 0.17], [0.08, 0, 0], [0.34, 0.018, 0.22]);
  }

  // ——— Detalhes do fato ———
  if (look.variant === 'business' || look.variant === 'taxi') {
    add(G.panel, '#facc15', [0.16, 1.28, 0.22], [0, 0, 0], [0.035, 0.06, 0.01]);
    add(G.panel, look.accent, [-0.19, 1.31, 0.2], [0, 0, 0], [0.055, 0.05, 0.012]);
  }

  if (look.variant === 'elegant') {
    add(G.skirt, look.accent, [0, 0.8, 0]);
    add(new THREE.TorusGeometry(0.115, 0.009, 5, 12), '#facc15', [0, 1.42, 0.13], [Math.PI / 2, 0, 0]);
  }

  // ——— Mochila / pasta ———
  if (look.bag) {
    add(G.bag, look.variant === 'student' ? '#1d4ed8' : '#334155', [0, 1.13, -0.26]);
    add(G.panel, '#0f172a', [0, 1.13, -0.33], [0, 0, 0], [0.18, 0.12, 0.03]);
    add(G.panel, '#0f172a', [-0.17, 1.34, -0.14], [0.2, 0, 0.18], [0.04, 0.22, 0.03]);
    add(G.panel, '#0f172a', [0.17, 1.34, -0.14], [0.2, 0, -0.18], [0.04, 0.22, 0.03]);
  }

  // ——— Auscultadores de estudante ———
  if (look.variant === 'student') {
    add(new THREE.TorusGeometry(0.19, 0.016, 5, 14, Math.PI), '#0f172a', [0, 1.68, 0], [0, 0, Math.PI]);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10), '#0f172a', [-0.19, 1.66, 0], [0, 0, Math.PI / 2]);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10), '#0f172a', [0.19, 1.66, 0], [0, 0, Math.PI / 2]);
  }

  return buildMerged(p);
}

function buildArm(look: Look, props: NpcAvatarProps, side: 1 | -1): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  const add = (
    geo: THREE.BufferGeometry,
    color: string,
    pos?: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number]
  ) => p.push(piece(geo, color, pos, rot, scale));

  // manga curta/comprida conforme a variante
  const longSleeve = look.variant === 'business' || look.variant === 'worker' || look.variant === 'chef' || look.variant === 'elegant';
  add(G.upperArm, props.shirt, [0, -0.16, 0]);
  add(G.forearm, longSleeve ? props.shirt : props.skin, [0, -0.45, 0]);
  add(G.hand, props.skin, [0, -0.62, 0]);

  // telemóvel na mão direita
  if (side === 1 && look.phone) {
    add(G.phone, '#0ea5e9', [0.02, -0.65, 0.075], [0.55, 0, 0.08]);
    add(G.phone, '#e0f2fe', [0.02, -0.65, 0.083], [0.55, 0, 0.08], [0.72, 0.78, 0.2]);
  }

  return buildMerged(p);
}

function buildThigh(look: Look): THREE.BufferGeometry {
  return piece(G.thigh, look.pants, [0, -0.21, 0]);
}

function buildShin(look: Look): THREE.BufferGeometry {
  const p = [
    piece(G.shin, look.pants, [0, -0.19, 0]),
    piece(G.shoe, look.shoes, [0, -0.37, 0.07]),
    piece(G.shoe, '#0f172a', [0, -0.405, 0.07], [0, 0, 0], [1.01, 0.22, 1.01]),
  ];
  return buildMerged(p);
}

export function NpcAvatar({
  seed,
  skin,
  hair,
  shirt,
  variant = 'casual',
  glasses = false,
  cap = false,
  height,
  build,
  scale = 1,
  phase = 0,
  moving = true,
  phone,
  bag,
}: NpcAvatarProps) {
  const look = useMemo(
    () => resolveLook({ seed, skin, hair, shirt, variant, glasses, cap, height, build, scale, phase, moving, phone, bag }),
    [seed, skin, hair, shirt, variant, glasses, cap, height, build, scale, phase, moving, phone, bag]
  );

  const geos = useMemo(() => {
    const body = buildBody(look, { seed, skin, hair, shirt, variant, glasses, cap, phone, bag });
    const armL = buildArm(look, { seed, skin, hair, shirt, variant }, -1);
    const armR = buildArm(look, { seed, skin, hair, shirt, variant }, 1);
    const thighL = buildThigh(look);
    const thighR = buildThigh(look);
    const shinL = buildShin(look);
    const shinR = buildShin(look);
    return { body, armL, armR, thighL, thighR, shinL, shinR };
  }, [look, seed, skin, hair, shirt, variant, glasses, cap, phone, bag]);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  const bodyMesh = useRef<THREE.Mesh>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const thighL = useRef<THREE.Mesh>(null!);
  const thighR = useRef<THREE.Mesh>(null!);
  const shinL = useRef<THREE.Group>(null!);
  const shinR = useRef<THREE.Group>(null!);

  useFrame((state) => {
    const t = state.clock.elapsedTime * (moving ? 6.2 : 1.6) + phase;
    const swing = moving ? Math.sin(t) * 0.52 : 0;
    const bob = moving ? Math.abs(Math.sin(t)) * 0.026 : Math.sin(t * 0.8) * 0.008;

    if (bodyMesh.current) {
      bodyMesh.current.position.y = bob;
      bodyMesh.current.rotation.z = moving ? Math.sin(t) * 0.012 : 0;
    }
    if (armL.current) {
      armL.current.position.y = 1.39 + bob;
      armL.current.rotation.x = -swing * 0.78;
      armL.current.rotation.z = -0.06;
    }
    if (armR.current) {
      armR.current.position.y = 1.39 + bob;
      armR.current.rotation.x = swing * 0.78;
      armR.current.rotation.z = 0.06;
    }
    if (thighL.current) thighL.current.rotation.x = swing;
    if (thighR.current) thighR.current.rotation.x = -swing;
    if (shinL.current) shinL.current.rotation.x = Math.max(0, -swing) * 0.72;
    if (shinR.current) shinR.current.rotation.x = Math.max(0, swing) * 0.72;
  });

  return (
    <group scale={[scale * look.build, scale * look.height, scale * look.build]}>
      <mesh ref={bodyMesh} geometry={geos.body} material={NPC_MATERIAL} castShadow />
      <group ref={armL} position={[-0.31 * look.build, 1.39, 0]}>
        <mesh geometry={geos.armL} material={NPC_MATERIAL} castShadow />
      </group>
      <group ref={armR} position={[0.31 * look.build, 1.39, 0]}>
        <mesh geometry={geos.armR} material={NPC_MATERIAL} castShadow />
      </group>
      <mesh ref={thighL} geometry={geos.thighL} material={NPC_MATERIAL} position={[-0.11 * look.build, 0.88, 0]} castShadow />
      <mesh ref={thighR} geometry={geos.thighR} material={NPC_MATERIAL} position={[0.11 * look.build, 0.88, 0]} castShadow />
      <group ref={shinL} position={[-0.11 * look.build, 0.46, 0]}>
        <mesh geometry={geos.shinL} material={NPC_MATERIAL} castShadow />
      </group>
      <group ref={shinR} position={[0.11 * look.build, 0.46, 0]}>
        <mesh geometry={geos.shinR} material={NPC_MATERIAL} castShadow />
      </group>
    </group>
  );
}

/** Escolhe uma variante de guarda-roupa a partir da profissão. */
export function npcVariantFor(text: string): NpcVariant {
  const s = (text || '').toLowerCase();
  if (s.includes('president') || s.includes('prefeitura') || s.includes('elegant')) return 'elegant';
  if (s.includes('médic') || s.includes('medic') || s.includes('engenheir') || s.includes('gestor') || s.includes('advog') || s.includes('candidat')) return 'business';
  if (s.includes('chef') || s.includes('cozinh') || s.includes('restaur')) return 'chef';
  if (s.includes('operador') || s.includes('fabril') || s.includes('taxista') || s.includes('motorista') || s.includes('vendedor')) return 'worker';
  if (s.includes('jornal') || s.includes('estudante')) return 'student';
  return 'casual';
}
