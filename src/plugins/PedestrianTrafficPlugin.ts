// src/plugins/PedestrianTrafficPlugin.ts
// Lively city: pedestrians distributed across the whole world, each with their own
// routine (work, shop, leisure, commute) and full-body walk animation.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

type Routine = 'work' | 'shop' | 'leisure' | 'commute' | 'rest';

export const PedestrianTrafficPlugin: BlueWorldPlugin = {
  id: 'pedestrian-traffic',
  name: 'Pedestrian Traffic',
  version: '2.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();
    const pedestrians: any[] = [];

    const colors = [0x38bdf8, 0xec4899, 0x10b981, 0xf59e0b, 0x8b5cf6, 0x06b6d4, 0xef4444, 0xf97316, 0x84cc16, 0x14b8a6];

    // Spawn across the whole city, not clustered
    const spawnZones = [
      { xMin: -60, xMax: 60, zMin: -12, zMax: 12 },   // main avenue
      { xMin: -50, xMax: 50, zMin: 14, zMax: 26 },    // north sidewalk
      { xMin: -50, xMax: 50, zMin: -26, zMax: -14 },  // south sidewalk
      { xMin: 15, xMax: 55, zMin: 18, zMax: 30 },     // east district
      { xMin: -55, xMax: -15, zMin: -30, zMax: -18 }, // west district
      { xMin: 70, xMax: 100, zMin: -20, zMax: 20 },   // extended area
      { xMin: -100, xMax: -70, zMin: -20, zMax: 20 }, // extended area
    ];

    for (let i = 0; i < 40; i++) {
      const zone = spawnZones[i % spawnZones.length];
      const x = zone.xMin + Math.random() * (zone.xMax - zone.xMin);
      const z = zone.zMin + Math.random() * (zone.zMax - zone.zMin);

      const p = new THREE.Group();

      // Body with varied proportions
      const heightScale = 0.85 + Math.random() * 0.3;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.28, 1.0 * heightScale, 8),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.55, metalness: 0.1 })
      );
      body.position.y = 0.5 * heightScale + 0.1;
      body.castShadow = true;
      p.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.6 })
      );
      head.position.y = 1.0 * heightScale + 0.22;
      head.castShadow = true;
      p.add(head);

      // Arms (for walk animation)
      const armGeo = new THREE.BoxGeometry(0.12, 0.7 * heightScale, 0.12);
      const armMat = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.6 });
      const armL = new THREE.Mesh(armGeo, armMat);
      armL.position.set(-0.32, 0.7 * heightScale, 0);
      armL.castShadow = true;
      p.add(armL);
      const armR = new THREE.Mesh(armGeo, armMat);
      armR.position.set(0.32, 0.7 * heightScale, 0);
      armR.castShadow = true;
      p.add(armR);

      // Legs
      const legGeo = new THREE.BoxGeometry(0.14, 0.5 * heightScale, 0.14);
      const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const legL = new THREE.Mesh(legGeo, legMat);
      legL.position.set(-0.12, 0.25 * heightScale, 0);
      legL.castShadow = true;
      p.add(legL);
      const legR = new THREE.Mesh(legGeo, legMat);
      legR.position.set(0.12, 0.25 * heightScale, 0);
      legR.castShadow = true;
      p.add(legR);

      p.position.set(x, 0, z);
      group.add(p);

      const routines: Routine[] = ['work', 'shop', 'leisure', 'commute', 'rest'];
      pedestrians.push({
        mesh: p,
        armL, armR, legL, legR,
        speed: 0.5 + Math.random() * 0.9,
        x, z,
        targetX: x + (Math.random() - 0.5) * 25,
        targetZ: z + (Math.random() - 0.5) * 12,
        pause: Math.random() * 2,
        routine: routines[i % routines.length],
        phase: Math.random() * Math.PI * 2,
        heightScale,
      });
    }

    (this as any)._group = group;
    (this as any)._pedestrians = pedestrians;
    ctx.scene.add(group);
  },
  update(ctx, delta, time) {
    const pedestrians = (this as any)._pedestrians as any[];
    if (!pedestrians) return;
    pedestrians.forEach((p) => {
      if (p.pause > 0) {
        p.pause -= delta;
        // idle animation: look around
        p.mesh.rotation.y = Math.sin(time * 0.6 + p.phase) * 0.3;
        p.armL.rotation.x = Math.sin(time * 1.5 + p.phase) * 0.1;
        p.armR.rotation.x = -Math.sin(time * 1.5 + p.phase) * 0.1;
        return;
      }
      const dx = p.targetX - p.x;
      const dz = p.targetZ - p.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 0.6) {
        // pick new target based on routine
        const range = p.routine === 'leisure' ? 15 : 25;
        p.targetX = p.x + (Math.random() - 0.5) * range;
        p.targetZ = p.z + (Math.random() - 0.5) * range;
        // keep within world bounds
        p.targetX = Math.max(-120, Math.min(120, p.targetX));
        p.targetZ = Math.max(-120, Math.min(120, p.targetZ));
        p.pause = 0.5 + Math.random() * 2;
        return;
      }
      const nx = dx / dist;
      const nz = dz / dist;
      p.x += nx * p.speed * delta;
      p.z += nz * p.speed * delta;
      p.mesh.position.x = p.x;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y = Math.atan2(nx, nz);

      // walk animation
      const stride = p.speed * 6;
      const swing = Math.sin(time * stride + p.phase) * 0.5;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      p.armL.rotation.x = -swing * 0.7;
      p.armR.rotation.x = swing * 0.7;
      p.mesh.position.y = Math.abs(Math.sin(time * stride + p.phase)) * 0.06;
    });
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};