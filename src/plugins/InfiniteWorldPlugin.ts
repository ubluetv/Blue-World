// src/plugins/InfiniteWorldPlugin.ts
// Infinite procedural world: chunks generated around the player, with LOD and cleanup.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

const CHUNK_SIZE = 64;
const VIEW_RADIUS = 3; // chunks in each direction
const MAX_CHUNKS = 49;

// Simple deterministic pseudo-noise (value noise) for terrain height/color
function hash(x: number, z: number): number {
  let n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}
function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  return a * (1 - ux) * (1 - uz) + b * ux * (1 - uz) + c * (1 - ux) * uz + d * ux * uz;
}
function terrainHeight(x: number, z: number): number {
  let h = 0;
  let amp = 6;
  let freq = 0.012;
  for (let i = 0; i < 4; i++) {
    h += smoothNoise(x * freq, z * freq) * amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  // flatten near origin (city area)
  const dist = Math.sqrt(x * x + z * z);
  if (dist < 90) h *= dist / 90;
  return h;
}

interface Chunk {
  key: string;
  cx: number;
  cz: number;
  mesh: THREE.Mesh;
  lod: THREE.LOD;
}

export const InfiniteWorldPlugin: BlueWorldPlugin = {
  id: 'infinite-world',
  name: 'Infinite World',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();
    const chunks = new Map<string, Chunk>();

    (this as any)._group = group;
    (this as any)._chunks = chunks;
    (this as any)._playerPos = { x: 0, z: 0 };

    ctx.scene.add(group);
    ctx.on('player:moved', (p: any) => {
      if (p) (this as any)._playerPos = { x: p.x, z: p.z };
    });

    // initial build
    buildChunksAround(this as any, ctx, 0, 0);
  },
  update(ctx, delta, time) {
    const playerPos = ctx.getPlayerPosition();
    const px = playerPos.x;
    const pz = playerPos.z;
    const chunks = (this as any)._chunks as Map<string, Chunk>;
    const group = (this as any)._group as THREE.Group;

    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);

    // Determine needed chunks
    const needed = new Set<string>();
    for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
      for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        needed.add(`${cx},${cz}`);
      }
    }

    // Remove far chunks
    for (const [key, chunk] of chunks) {
      if (!needed.has(key)) {
        group.remove(chunk.lod);
        chunks.delete(key);
      }
    }

    // Add missing chunks (skip the central city island area)
    for (const key of needed) {
      if (chunks.has(key)) continue;
      if (chunks.size >= MAX_CHUNKS) continue;
      const [cx, cz] = key.split(',').map(Number);
      const centerDist = Math.sqrt((cx * CHUNK_SIZE) ** 2 + (cz * CHUNK_SIZE) ** 2);
      if (centerDist < 80) continue; // keep the hand-crafted city island
      const chunk = createChunk(cx, cz);
      chunks.set(key, chunk);
      group.add(chunk.lod);
    }
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};

function createChunk(cx: number, cz: number): Chunk {
  const key = `${cx},${cz}`;
  const lod = new THREE.LOD();

  // High detail
  const highGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 32, 32);
  const highMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
  const highMesh = new THREE.Mesh(highGeo, highMat);
  paintTerrain(highGeo, cx, cz, 32);
  lod.addLevel(highMesh, 0);

  // Medium detail
  const medGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 8, 8);
  const medMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
  const medMesh = new THREE.Mesh(medGeo, medMat);
  paintTerrain(medGeo, cx, cz, 8);
  lod.addLevel(medMesh, 80);

  // Low detail
  const lowGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 2, 2);
  const lowMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
  const lowMesh = new THREE.Mesh(lowGeo, lowMat);
  paintTerrain(lowGeo, cx, cz, 2);
  lod.addLevel(lowMesh, 200);

  lod.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
  lod.rotation.x = -Math.PI / 2;

  // add some vegetation instances
  addVegetation(lod, cx, cz);

  return { key, cx, cz, mesh: highMesh, lod };
}

function paintTerrain(geo: THREE.PlaneGeometry, cx: number, cz: number, segs: number) {
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const wx = cx * CHUNK_SIZE + lx;
    const wz = cz * CHUNK_SIZE + ly;
    const h = terrainHeight(wx, wz);
    pos.setZ(i, h);
    // color by height
    let r = 0.1, g = 0.4, b = 0.2;
    if (h < -2) { r = 0.1; g = 0.3; b = 0.5; } // water-ish
    else if (h < 0.5) { r = 0.76; g = 0.6; b = 0.4; } // sand
    else if (h < 4) { r = 0.15; g = 0.5; b = 0.2; } // grass
    else { r = 0.4; g = 0.4; b = 0.45; } // rock
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function addVegetation(parent: THREE.LOD, cx: number, cz: number) {
  const vegGroup = new THREE.Group();
  const treeCount = 6 + Math.floor(hash(cx * 7, cz * 13) * 8);
  for (let i = 0; i < treeCount; i++) {
    const rx = (hash(cx + i, cz) - 0.5) * CHUNK_SIZE * 0.8;
    const rz = (hash(cx, cz + i) - 0.5) * CHUNK_SIZE * 0.8;
    const wx = cx * CHUNK_SIZE + rx;
    const wz = cz * CHUNK_SIZE + rz;
    const h = terrainHeight(wx, wz);
    if (h < 0.5) continue; // no trees in water/sand
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.3, 2.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x3f2a1a, roughness: 0.9 })
    );
    trunk.position.y = 1.25;
    trunk.castShadow = true;
    tree.add(trunk);
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 3, 7),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5, flatShading: true })
    );
    foliage.position.y = 3.5;
    foliage.castShadow = true;
    tree.add(foliage);
    tree.position.set(rx, h, rz);
    vegGroup.add(tree);
  }
  parent.add(vegGroup);
}

function buildChunksAround(plugin: any, ctx: any, px: number, pz: number) {
  // initial chunks handled by update
}