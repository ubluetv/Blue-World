// src/plugins/FloatingOrbsPlugin.ts
// game 3D plugin: renders floating glowing orbs above the city that pulse with time.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

export const FloatingOrbsPlugin: BlueWorldPlugin = {
  id: 'floating-orbs',
  name: 'Floating Orbs',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();
    const orbs: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 28;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 16, 16),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: 0.85,
        })
      );
      orb.position.set(Math.cos(angle) * r, 6 + Math.sin(i) * 2, Math.sin(angle) * r);
      orb.castShadow = false;
      group.add(orb);
      orbs.push(orb);
    }
    (this as any)._group = group;
    (this as any)._orbs = orbs;
    ctx.scene.add(group);
  },
  update(ctx, delta, time) {
    const group = (this as any)._group as THREE.Group;
    const orbs = (this as any)._orbs as THREE.Mesh[];
    if (!group) return;
    group.rotation.y += delta * 0.15;
    orbs.forEach((orb, i) => {
      orb.position.y = 6 + Math.sin(time * 1.2 + i) * 2.2;
      const mat = orb.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.4 + Math.sin(time * 2 + i) * 0.3;
    });
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};