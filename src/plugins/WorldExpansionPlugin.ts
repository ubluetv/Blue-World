// src/plugins/WorldExpansionPlugin.ts
// Expands the world with distant islands and outposts beyond the main city island.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

export const WorldExpansionPlugin: BlueWorldPlugin = {
  id: 'world-expansion',
  name: 'World Expansion',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();

    const islandPositions = [
      { x: 110, z: 40, r: 18, color: 0x1e3a5f },
      { x: -120, z: -30, r: 22, color: 0x1e3a5f },
      { x: 60, z: -110, r: 16, color: 0x1e3a5f },
      { x: -80, z: 100, r: 20, color: 0x1e3a5f },
    ];

    islandPositions.forEach((is) => {
      // island base (cylinder)
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(is.r, is.r + 4, 3, 24),
        new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 })
      );
      base.position.set(is.x, -1.2, is.z);
      base.receiveShadow = true;
      group.add(base);

      // sand ring
      const sand = new THREE.Mesh(
        new THREE.RingGeometry(is.r, is.r + 6, 24),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.95 })
      );
      sand.rotation.x = -Math.PI / 2;
      sand.position.set(is.x, -0.1, is.z);
      group.add(sand);

      // a few trees
      for (let t = 0; t < 5; t++) {
        const ang = (t / 5) * Math.PI * 2;
        const tr = is.r * 0.5;
        const tree = new THREE.Group();
        tree.position.set(is.x + Math.cos(ang) * tr, 0, is.z + Math.sin(ang) * tr);
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.5, 4, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
        );
        trunk.position.y = 2;
        trunk.castShadow = true;
        tree.add(trunk);
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.2, 3.5, 8),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45, flatShading: true })
        );
        foliage.position.y = 5;
        foliage.castShadow = true;
        tree.add(foliage);
        group.add(tree);
      }

      // a small outpost building
      const outpost = new THREE.Mesh(
        new THREE.BoxGeometry(6, 5, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.6 })
      );
      outpost.position.set(is.x, 2.5, is.z);
      outpost.castShadow = true;
      group.add(outpost);
    });

    (this as any)._group = group;
    ctx.scene.add(group);
  },
  update(ctx, delta, time) {
    const group = (this as any)._group as THREE.Group;
    if (group) group.rotation.y += delta * 0.005;
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};