// src/plugins/types.ts
// Contract for 3D plugins in Blue World.
// A plugin can add meshes, systems, UI overlays and react to world events.

import * as THREE from 'three';

export interface PluginContext {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  getPlayerPosition: () => { x: number; y: number; z: number };
  getCityId: () => string;
  emit: (event: string, payload?: any) => void;
  on: (event: string, cb: (payload?: any) => void) => void;
  off: (event: string, cb: (payload?: any) => void) => void;
}

export interface BlueWorldPlugin {
  id: string;
  name: string;
  version: string;
  // Called once when plugin is registered and scene is ready
  init?: (ctx: PluginContext) => void | Promise<void>;
  // Called every frame with delta time
  update?: (ctx: PluginContext, delta: number, time: number) => void;
  // Called when plugin is unregistered / scene disposed
  dispose?: (ctx: PluginContext) => void;
  // Optional: register 3D objects to be added to scene
  objects?: THREE.Object3D[];
}