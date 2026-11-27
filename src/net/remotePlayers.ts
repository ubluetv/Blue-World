// src/net/remotePlayers.ts
// Shared store of remote (multiplayer) players, updated by the socket client.

import { RemotePlayer } from './socket';

const store = new Map<string, RemotePlayer>();
const listeners = new Set<() => void>();

export const remotePlayersStore = {
  set(id: string, p: RemotePlayer) {
    store.set(id, { ...p, lastSeen: Date.now() });
    listeners.forEach((l) => l());
  },
  remove(id: string) {
    if (store.delete(id)) listeners.forEach((l) => l());
  },
  snapshot(players: RemotePlayer[]) {
    store.clear();
    players.forEach((p) => store.set(p.id, { ...p, lastSeen: Date.now() }));
    listeners.forEach((l) => l());
  },
  updateMove(m: { id: string; x: number; z: number; rot: number; mode?: string }) {
    const p = store.get(m.id);
    if (!p) return;
    p.x = m.x;
    p.z = m.z;
    p.rot = m.rot;
    if (m.mode) p.mode = m.mode;
    p.lastSeen = Date.now();
    listeners.forEach((l) => l());
  },
  getAll(): RemotePlayer[] {
    // prune stale (>20s)
    const now = Date.now();
    for (const [id, p] of store) {
      if (now - p.lastSeen > 20000) store.delete(id);
    }
    return Array.from(store.values());
  },
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
};

// Ponte de diagnóstico para testes e suporte.
if (typeof window !== 'undefined') {
  (window as any).__bwRemotePlayers = remotePlayersStore;
}