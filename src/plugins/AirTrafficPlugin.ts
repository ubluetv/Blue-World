// src/plugins/AirTrafficPlugin.ts
// Air traffic: planes and helicopters crossing the sky above Blue World.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

export const AirTrafficPlugin: BlueWorldPlugin = {
  id: 'air-traffic',
  name: 'Air Traffic',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();
    const planes: { mesh: THREE.Group; speed: number; altitude: number; dir: number; x: number; z: number }[] = [];

    for (let i = 0; i < 4; i++) {
      const plane = new THREE.Group();
      // fuselage
      const fus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 6, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 })
      );
      fus.rotation.z = Math.PI / 2;
      fus.castShadow = true;
      plane.add(fus);
      // wings
      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.15, 9),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5 })
      );
      wing.position.y = 0.1;
      plane.add(wing);
      // tail
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.12, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x64748b })
      );
      tail.position.set(-2.4, 0.6, 0);
      plane.add(tail);

      const altitude = 28 + Math.random() * 12;
      const dir = Math.random() > 0.5 ? 1 : -1;
      plane.position.set(dir > 0 ? -90 : 90, altitude, (Math.random() - 0.5) * 60);
      group.add(plane);
      planes.push({ mesh: plane, speed: 0.4 + Math.random() * 0.3, altitude, dir, x: plane.position.x, z: plane.position.z });
    }

    (this as any)._group = group;
    (this as any)._planes = planes;
    ctx.scene.add(group);
  },
  update(ctx, delta, time) {
    const planes = (this as any)._planes as any[];
    if (!planes) return;
    planes.forEach((p) => {
      p.x += p.speed * p.dir * delta * 60 * 0.05;
      p.mesh.position.x = p.x;
      p.mesh.position.y = p.altitude + Math.sin(time * 0.5 + p.x * 0.01) * 0.8;
      p.mesh.position.z = p.z;
      p.mesh.rotation.y = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.mesh.rotation.z = Math.sin(time * 0.8) * 0.05;
      if (p.dir > 0 && p.x > 100) { p.x = -100; p.z = (Math.random() - 0.5) * 60; }
      if (p.dir < 0 && p.x < -100) { p.x = 100; p.z = (Math.random() - 0.5) * 60; }
    });
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};