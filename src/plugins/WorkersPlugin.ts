// src/plugins/WorkersPlugin.ts
// NPCs working at their posts: builders, chefs, cashiers, guards, delivery staff.
// Each worker has a station, animation and interaction.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

type WorkType = 'build' | 'cook' | 'cashier' | 'guard' | 'deliver' | 'clean';

export const WorkersPlugin: BlueWorldPlugin = {
  id: 'workers',
  name: 'Workers at Posts',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    const group = new THREE.Group();
    const workers: any[] = [];

    const stations: { x: number; z: number; type: WorkType; color: number }[] = [
      { x: 22, z: 12, type: 'build', color: 0xf59e0b },
      { x: 16, z: 12, type: 'cook', color: 0x10b981 },
      { x: -16, z: 12, type: 'deliver', color: 0xec4899 },
      { x: -4, z: 12, type: 'guard', color: 0x06b6d4 },
      { x: -34, z: 12, type: 'guard', color: 0x8b5cf6 },
      { x: 0, z: -16, type: 'cashier', color: 0x6366f1 },
      { x: 44, z: 20, type: 'cashier', color: 0x3b82f6 },
      { x: -44, z: 20, type: 'build', color: 0x0369a1 },
      { x: 20, z: 20, type: 'cook', color: 0x0284c7 },
      { x: -20, z: 20, type: 'clean', color: 0x0ea5e9 },
      { x: 20, z: -22, type: 'deliver', color: 0x10b981 },
      { x: -20, z: -22, type: 'guard', color: 0x10b981 },
    ];

    stations.forEach((st, idx) => {
      const w = new THREE.Group();
      w.position.set(st.x, 0, st.z);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.1, 0.4),
        new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.55, metalness: 0.15 })
      );
      body.position.y = 1.2;
      body.castShadow = true;
      w.add(body);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.6 })
      );
      head.position.y = 2.0;
      head.castShadow = true;
      w.add(head);

      // Hat depending on type
      if (st.type === 'build') {
        const hat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.42, 0.22, 12),
          new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.3 })
        );
        hat.position.y = 2.25;
        w.add(hat);
      } else if (st.type === 'cook') {
        const hat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.28, 0.6, 12),
          new THREE.MeshStandardMaterial({ color: 0xffffff })
        );
        hat.position.y = 2.45;
        w.add(hat);
      } else if (st.type === 'guard') {
        const hat = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 0.15, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x1e293b })
        );
        hat.position.y = 2.2;
        w.add(hat);
      }

      // Tool
      let tool: THREE.Mesh | null = null;
      if (st.type === 'build') {
        tool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
        );
        tool.position.set(0.35, 1.0, 0.25);
        w.add(tool);
      } else if (st.type === 'clean') {
        tool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
        );
        tool.position.set(0.3, 0.9, 0.2);
        tool.rotation.x = 0.3;
        w.add(tool);
      }

      // Overhead label
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 48;
      const c2 = canvas.getContext('2d');
      if (c2) {
        c2.fillStyle = 'rgba(2,6,23,0.85)';
        c2.roundRect(2, 2, 188, 44, 10);
        c2.fill();
        c2.strokeStyle = '#38bdf8';
        c2.lineWidth = 2;
        c2.stroke();
        c2.fillStyle = '#ffffff';
        c2.font = 'bold 16px sans-serif';
        c2.textAlign = 'center';
        const labels: Record<WorkType, string> = {
          build: 'Construtor',
          cook: 'Chef',
          cashier: 'Caixa',
          guard: 'Segurança',
          deliver: 'Entregador',
          clean: 'Limpeza',
        };
        c2.fillText(labels[st.type], 96, 30);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const tag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.4),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      tag.position.y = 2.6;
      w.add(tag);

      group.add(w);
      workers.push({ mesh: w, tool, type: st.type, baseX: st.x, baseZ: st.z, phase: idx * 0.7 });
    });

    (this as any)._group = group;
    (this as any)._workers = workers;
    ctx.scene.add(group);
  },
  update(ctx, delta, time) {
    const workers = (this as any)._workers as any[];
    if (!workers) return;
    workers.forEach((w) => {
      const type = w.type;
      if (type === 'build') {
        if (w.tool) w.tool.rotation.x = Math.sin(time * 6 + w.phase) * 0.8;
        w.mesh.rotation.y = Math.sin(time * 0.5 + w.phase) * 0.15;
      } else if (type === 'cook') {
        w.mesh.rotation.y = Math.sin(time * 2 + w.phase) * 0.4;
        if (w.mesh.children[1]) w.mesh.children[1].rotation.x = Math.sin(time * 4 + w.phase) * 0.3;
      } else if (type === 'cashier') {
        w.mesh.rotation.y = Math.sin(time * 0.8 + w.phase) * 0.1;
        // typing motion
        if (w.mesh.children[0]) w.mesh.children[0].position.y = 1.2 + Math.sin(time * 8 + w.phase) * 0.05;
      } else if (type === 'guard') {
        // patrol small circle
        w.mesh.position.x = w.baseX + Math.sin(time * 0.6 + w.phase) * 1.5;
        w.mesh.position.z = w.baseZ + Math.cos(time * 0.6 + w.phase) * 1.5;
        w.mesh.rotation.y = time * 0.6 + w.phase + Math.PI / 2;
      } else if (type === 'deliver') {
        // walk back and forth
        const off = Math.sin(time * 0.8 + w.phase) * 3;
        w.mesh.position.x = w.baseX + off;
        w.mesh.rotation.y = off > 0 ? Math.PI / 2 : -Math.PI / 2;
        // arm swing
        if (w.mesh.children[2]) w.mesh.children[2].rotation.x = Math.sin(time * 6) * 0.4;
      } else if (type === 'clean') {
        if (w.tool) {
          w.tool.rotation.x = 0.3 + Math.sin(time * 4 + w.phase) * 0.5;
          w.tool.position.y = 0.9 + Math.sin(time * 4 + w.phase) * 0.2;
        }
        w.mesh.rotation.y = Math.sin(time * 0.4 + w.phase) * 0.2;
      }
    });
  },
  dispose(ctx) {
    const group = (this as any)._group as THREE.Group;
    if (group) ctx.scene.remove(group);
  },
};