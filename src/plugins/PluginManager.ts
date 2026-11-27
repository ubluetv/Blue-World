// src/plugins/PluginManager.ts
// Central registry for 3D plugins. Supports hot registration, lifecycle and events.

import * as THREE from 'three';
import { BlueWorldPlugin, PluginContext } from './types';

type EventHandler = (payload?: any) => void;

export class PluginManager {
  private plugins = new Map<string, BlueWorldPlugin>();
  private ctx: PluginContext | null = null;
  private events = new Map<string, Set<EventHandler>>();
  private initialized = false;

  setContext(ctx: PluginContext) {
    this.ctx = ctx;
    // Initialize any already-registered plugins
    if (!this.initialized) {
      this.initialized = true;
      for (const plugin of this.plugins.values()) {
        this.safeInit(plugin);
      }
    }
  }

  register(plugin: BlueWorldPlugin) {
    if (this.plugins.has(plugin.id)) {
      console.warn(`Plugin ${plugin.id} already registered, replacing.`);
      this.unregister(plugin.id);
    }
    this.plugins.set(plugin.id, plugin);
    if (plugin.objects && this.ctx) {
      plugin.objects.forEach((o) => this.ctx!.scene.add(o));
    }
    if (this.ctx) this.safeInit(plugin);
  }

  unregister(id: string) {
    const plugin = this.plugins.get(id);
    if (!plugin) return;
    if (this.ctx) {
      try {
        plugin.dispose?.(this.ctx);
      } catch (e) {
        console.error(`Plugin ${id} dispose error:`, e);
      }
      plugin.objects?.forEach((o) => this.ctx!.scene.remove(o));
    }
    this.plugins.delete(id);
  }

  get(id: string) {
    return this.plugins.get(id);
  }

  list() {
    return Array.from(this.plugins.values()).map((p) => ({ id: p.id, name: p.name, version: p.version }));
  }

  update(delta: number, time: number) {
    if (!this.ctx) return;
    for (const plugin of this.plugins.values()) {
      try {
        plugin.update?.(this.ctx, delta, time);
      } catch (e) {
        console.error(`Plugin ${plugin.id} update error:`, e);
      }
    }
  }

  // Event bus
  emit(event: string, payload?: any) {
    const set = this.events.get(event);
    if (set) set.forEach((cb) => {
      try { cb(payload); } catch (e) { console.error(e); }
    });
  }

  on(event: string, cb: EventHandler) {
    if (!this.events.has(event)) this.events.set(event, new Set());
    this.events.get(event)!.add(cb);
  }

  off(event: string, cb: EventHandler) {
    this.events.get(event)?.delete(cb);
  }

  private safeInit(plugin: BlueWorldPlugin) {
    if (!this.ctx) return;
    try {
      const r = plugin.init?.(this.ctx);
      if (r && typeof (r as any).then === 'function') {
        (r as Promise<void>).catch((e) => console.error(`Plugin ${plugin.id} init error:`, e));
      }
    } catch (e) {
      console.error(`Plugin ${plugin.id} init error:`, e);
    }
  }
}

export const pluginManager = new PluginManager();