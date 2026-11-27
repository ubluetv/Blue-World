/**
 * InstancedDistricts — renderer de distritos do Blue Engine v2.
 *
 * O motor antigo criava um <FillerBlock> React com 3–5 meshes por edifício.
 * Numa cidade com 500 edifícios isso eram >1500 draw calls por frame.
 *
 * Este componente desenha TODOS os edifícios de preenchimento com apenas
 * 6 InstancedMesh (corpo, janelas, 3 tipos de telhado e chaminé), cujas
 * matrizes são atualizadas apenas quando o jogador muda de chunk.
 * Resultado: cidades grandes com dezenas de milhares de edifícios continuam
 * a correr a FPS alto, porque o custo é constante em relação ao tamanho.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { windowTexture } from './textures';
import { CHUNK_SIZE, SpatialIndex, chunkCoord } from './spatialIndex';
import type { computeFillerBuildings } from './cityLayout';

type Filler = ReturnType<typeof computeFillerBuildings>[number];

/** Raio de desenho detalhado; fora disto os edifícios são escondidos. */
const VIEW_DISTANCE = 340;
/** Intervalo entre atualizações das matrizes (ms). */
const UPDATE_MS = 220;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

type RoofKind = 'flat' | 'peak' | 'dome';

function roofKindOf(f: Filler): RoofKind {
  if (f.variant.includes('domo') || f.variant.includes('estádio')) return 'dome';
  if (f.variant.includes('sobrado') || f.type === 'residence') return 'peak';
  return 'flat';
}

function isGlass(f: Filler) {
  return f.variant.includes('vidro') || f.variant.includes('torre');
}

function hasChimney(f: Filler) {
  return f.variant.includes('chaminé') || f.variant.includes('silo');
}

export function InstancedDistricts({ filler, night }: { filler: Filler[]; night: number }) {
  const body = useRef<THREE.InstancedMesh>(null!);
  const windows = useRef<THREE.InstancedMesh>(null!);
  const roofFlat = useRef<THREE.InstancedMesh>(null!);
  const roofPeak = useRef<THREE.InstancedMesh>(null!);
  const roofDome = useRef<THREE.InstancedMesh>(null!);
  const chimney = useRef<THREE.InstancedMesh>(null!);

  const win = useMemo(() => windowTexture(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  const index = useMemo(
    () =>
      new SpatialIndex(
        filler.map((f) => ({ x: f.pos[0], z: f.pos[2], item: f }))
      ),
    [filler]
  );

  const last = useRef({ cx: Number.NaN, cz: Number.NaN, t: 0 });

  useEffect(() => {
    const meshes = [body, windows, roofFlat, roofPeak, roofDome, chimney];
    for (const ref of meshes) {
      const mesh = ref.current;
      if (!mesh) continue;
      for (let i = 0; i < filler.length; i++) mesh.setMatrixAt(i, HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
    }
    last.current.cx = Number.NaN;
    last.current.cz = Number.NaN;
    last.current.t = 0;
  }, [filler]);

  useFrame(() => {
    const t = performance.now();
    if (t - last.current.t < UPDATE_MS) return;
    last.current.t = t;

    const px = worldBus.playerX;
    const pz = worldBus.playerZ;
    const cx = chunkCoord(px);
    const cz = chunkCoord(pz);
    if (cx === last.current.cx && cz === last.current.cz) return;
    last.current.cx = cx;
    last.current.cz = cz;

    const visible = new Set(index.queryRadius(px, pz, VIEW_DISTANCE).map((p) => p.item));

    for (let i = 0; i < filler.length; i++) {
      const f = filler[i];
      if (!visible.has(f)) {
        body.current?.setMatrixAt(i, HIDDEN);
        windows.current?.setMatrixAt(i, HIDDEN);
        roofFlat.current?.setMatrixAt(i, HIDDEN);
        roofPeak.current?.setMatrixAt(i, HIDDEN);
        roofDome.current?.setMatrixAt(i, HIDDEN);
        chimney.current?.setMatrixAt(i, HIDDEN);
        continue;
      }

      const [x, , z] = f.pos;
      const h = f.height;

      // Corpo principal
      dummy.position.set(x, h / 2, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(9, h, 9);
      dummy.updateMatrix();
      body.current?.setMatrixAt(i, dummy.matrix);
      color.set(isGlass(f) ? '#7dd3fc' : f.color);
      body.current?.setColorAt(i, color);

      // Janelas na fachada (mesmo padrão do motor antigo)
      dummy.position.set(x, h / 2 + 0.6, z + 4.52);
      dummy.scale.set(7.6, Math.max(1.5, h - 2.4), 0.04);
      dummy.updateMatrix();
      windows.current?.setMatrixAt(i, dummy.matrix);

      // Telhado — apenas um dos três é visível por edifício
      const kind = roofKindOf(f);
      if (kind === 'dome') {
        dummy.position.set(x, h + 1, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(6, 5, 6);
        dummy.updateMatrix();
        roofDome.current?.setMatrixAt(i, dummy.matrix);
        roofFlat.current?.setMatrixAt(i, HIDDEN);
        roofPeak.current?.setMatrixAt(i, HIDDEN);
      } else if (kind === 'peak') {
        dummy.position.set(x, h + 1.2, z);
        dummy.rotation.set(0, Math.PI / 4, 0);
        dummy.scale.set(7, 2.4, 7);
        dummy.updateMatrix();
        roofPeak.current?.setMatrixAt(i, dummy.matrix);
        roofFlat.current?.setMatrixAt(i, HIDDEN);
        roofDome.current?.setMatrixAt(i, HIDDEN);
      } else {
        dummy.position.set(x, h + 0.2, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(9.4, 0.4, 9.4);
        dummy.updateMatrix();
        roofFlat.current?.setMatrixAt(i, dummy.matrix);
        roofPeak.current?.setMatrixAt(i, HIDDEN);
        roofDome.current?.setMatrixAt(i, HIDDEN);
      }

      // Chaminé / silo
      if (hasChimney(f)) {
        dummy.position.set(x + 2.4, h + 2.6, z - 1.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.1, 6.4, 1.1);
        dummy.updateMatrix();
        chimney.current?.setMatrixAt(i, dummy.matrix);
      } else {
        chimney.current?.setMatrixAt(i, HIDDEN);
      }
    }

    body.current!.instanceMatrix.needsUpdate = true;
    windows.current!.instanceMatrix.needsUpdate = true;
    roofFlat.current!.instanceMatrix.needsUpdate = true;
    roofPeak.current!.instanceMatrix.needsUpdate = true;
    roofDome.current!.instanceMatrix.needsUpdate = true;
    chimney.current!.instanceMatrix.needsUpdate = true;
    if (body.current!.instanceColor) body.current!.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={body}
        args={[undefined, undefined, filler.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.6} metalness={0.15} />
      </instancedMesh>

      <instancedMesh ref={windows} args={[undefined, undefined, filler.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={win}
          emissiveMap={win}
          emissive="#fbbf24"
          emissiveIntensity={0.1 + night * 0.8}
          color={night > 0.5 ? '#fbbf24' : '#0f172a'}
          roughness={0.85}
        />
      </instancedMesh>

      <instancedMesh
        ref={roofFlat}
        args={[undefined, undefined, filler.length]}
        castShadow
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#1e293b" roughness={0.8} />
      </instancedMesh>

      <instancedMesh
        ref={roofPeak}
        args={[undefined, undefined, filler.length]}
        castShadow
        frustumCulled={false}
      >
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.85} />
      </instancedMesh>

      <instancedMesh
        ref={roofDome}
        args={[undefined, undefined, filler.length]}
        castShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.5} />
      </instancedMesh>

      <instancedMesh
        ref={chimney}
        args={[undefined, undefined, filler.length]}
        castShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.8, 1.1, 1, 10]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.7} />
      </instancedMesh>
    </group>
  );
}
