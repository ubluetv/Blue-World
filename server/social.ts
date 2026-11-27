/**
 * Blue World — Rede social e telemóvel.
 *
 * • Amigos persistentes (data/social.json)
 * • Mensagens diretas online/offline (entregues quando o destinatário volta)
 * • Chamadas de voz com sinalização WebRTC (o áudio vai direto entre jogadores)
 * • Presença online e pedidos de amizade em tempo real via Socket.IO
 *
 * A identidade usada é o playerId do socket (o citizenId da conta ou o ID
 * local estável de visitante). As mensagens ficam guardadas no servidor,
 * por isso funcionam mesmo que o outro jogador esteja offline.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Server as SocketIOServer, Socket } from 'socket.io';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const SOCIAL_FILE = path.join(DATA_DIR, 'social.json');

const MAX_MESSAGES = 8000;
const MAX_CALLS = 3000;
const MAX_REQUESTS = 400;

export type SocialProfile = {
  id: string;
  name: string;
  citizenId: string;
  avatar?: string;
  online?: boolean;
  /** número curto mostrado no telemóvel Blue World */
  extension?: string;
};

export type SocialMessage = {
  id: string;
  from: string;
  to: string;
  text: string;
  at: number;
  read: boolean;
};

export type SocialCallLog = {
  id: string;
  from: string;
  to: string;
  at: number;
  duration: number;
  status: 'completed' | 'missed' | 'declined' | 'cancelled';
};

export type SocialFriendRequest = {
  id: string;
  from: string;
  to: string;
  at: number;
  fromProfile?: SocialProfile;
};

type StoredProfile = {
  id: string;
  name: string;
  citizenId: string;
  avatar?: string;
  updatedAt: number;
};

type Store = {
  profiles: Record<string, StoredProfile>;
  friends: Record<string, string[]>;
  requests: SocialFriendRequest[];
  messages: SocialMessage[];
  calls: SocialCallLog[];
};

type PendingCall = {
  id: string;
  from: string;
  to: string;
  startedAt: number;
  acceptedAt?: number;
  accepted: boolean;
  video: boolean;
};

let store: Store = { profiles: {}, friends: {}, requests: [], messages: [], calls: [] };
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** playerId -> sockets abertos (permite várias abas) */
const online = new Map<string, Set<string>>();
const pendingCalls = new Map<string, PendingCall>();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function safeRead<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw.replace(/^\uFEFF/, '')) as T;
  } catch (err) {
    console.warn('[social] Não foi possível ler social.json:', (err as Error)?.message);
    return fallback;
  }
}

function writeAtomic(file: string, value: unknown) {
  ensureDataDir();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function load() {
  if (loaded) return;
  ensureDataDir();
  const raw = safeRead<Partial<Store>>(SOCIAL_FILE, {});
  store = {
    profiles: raw.profiles && typeof raw.profiles === 'object' ? raw.profiles : {},
    friends: raw.friends && typeof raw.friends === 'object' ? raw.friends : {},
    requests: Array.isArray(raw.requests) ? raw.requests : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    calls: Array.isArray(raw.calls) ? raw.calls : [],
  };
  loaded = true;
}

function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      writeAtomic(SOCIAL_FILE, store);
    } catch (err) {
      console.warn('[social] Falha ao guardar:', (err as Error)?.message);
    }
  }, 400);
}

function trim() {
  if (store.messages.length > MAX_MESSAGES) store.messages = store.messages.slice(-MAX_MESSAGES);
  if (store.calls.length > MAX_CALLS) store.calls = store.calls.slice(-MAX_CALLS);
  if (store.requests.length > MAX_REQUESTS) store.requests = store.requests.slice(-MAX_REQUESTS);
}

function ensureProfile(id: string, name?: string, citizenId?: string, avatar?: string) {
  if (!id) return null;
  const existing = store.profiles[id];
  if (!existing) {
    store.profiles[id] = {
      id,
      name: (name || 'Cidadão Blue').slice(0, 60),
      citizenId: (citizenId || id).slice(0, 60),
      avatar,
      updatedAt: Date.now(),
    };
    saveSoon();
  } else {
    let changed = false;
    if (name && name !== existing.name) {
      existing.name = name.slice(0, 60);
      changed = true;
    }
    if (citizenId && citizenId !== existing.citizenId) {
      existing.citizenId = citizenId.slice(0, 60);
      changed = true;
    }
    if (avatar && avatar !== existing.avatar) {
      existing.avatar = avatar;
      changed = true;
    }
    if (changed) {
      existing.updatedAt = Date.now();
      saveSoon();
    }
  }
  return store.profiles[id];
}

function profileOf(id: string): SocialProfile | null {
  const p = store.profiles[id];
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    citizenId: p.citizenId,
    avatar: p.avatar,
    online: (online.get(id)?.size || 0) > 0,
    extension: extensionFor(p.id),
  };
}

function isOnline(id: string) {
  return (online.get(id)?.size || 0) > 0;
}

function friendsOf(id: string) {
  return store.friends[id] || [];
}

function isFriend(a: string, b: string) {
  return friendsOf(a).includes(b);
}

function addFriend(a: string, b: string) {
  if (!store.friends[a]) store.friends[a] = [];
  if (!store.friends[b]) store.friends[b] = [];
  if (!store.friends[a].includes(b)) store.friends[a].push(b);
  if (!store.friends[b].includes(a)) store.friends[b].push(a);
  store.requests = store.requests.filter(
    (r) => !((r.from === a && r.to === b) || (r.from === b && r.to === a))
  );
  saveSoon();
}

function removeFriend(a: string, b: string) {
  store.friends[a] = friendsOf(a).filter((x) => x !== b);
  store.friends[b] = friendsOf(b).filter((x) => x !== a);
  saveSoon();
}

function onlineProfiles(): SocialProfile[] {
  return Array.from(online.keys())
    .map((id) => profileOf(id))
    .filter((p): p is SocialProfile => Boolean(p));
}

function socialStateFor(playerId: string) {
  ensureProfile(playerId);
  const friends = friendsOf(playerId)
    .map((id) => profileOf(id))
    .filter((p): p is SocialProfile => Boolean(p));
  const requests = store.requests
    .filter((r) => r.to === playerId)
    .map((r) => ({ ...r, fromProfile: profileOf(r.from) || undefined }));
  const messages = store.messages
    .filter((m) => m.from === playerId || m.to === playerId)
    .slice(-400);
  const calls = store.calls
    .filter((c) => c.from === playerId || c.to === playerId)
    .slice(-80);
  return {
    me: profileOf(playerId),
    friends,
    requests,
    messages,
    calls,
    online: onlineProfiles(),
    serverTime: Date.now(),
  };
}

function emitTo(io: SocketIOServer, playerId: string, event: string, payload: unknown) {
  const sockets = online.get(playerId);
  if (!sockets) return 0;
  for (const sid of sockets) io.to(sid).emit(event, payload);
  return sockets.size;
}

function sendState(io: SocketIOServer, playerId: string) {
  const sockets = online.get(playerId);
  if (!sockets) return;
  const state = socialStateFor(playerId);
  for (const sid of sockets) io.to(sid).emit('social:state', state);
}

function broadcastOnline(io: SocketIOServer) {
  io.emit('social:online', onlineProfiles());
}

function socketPlayerId(socket: Socket, fallback?: unknown): string {
  const fromSocket = typeof socket.data?.playerId === 'string' ? socket.data.playerId : '';
  if (fromSocket) return fromSocket;
  // O telemóvel pode ligar-se antes do join no mundo; a identidade social
  // fica em socialId e deve servir para as ações seguintes.
  const socialId = typeof socket.data?.socialId === 'string' ? socket.data.socialId : '';
  if (socialId) return socialId;
  return typeof fallback === 'string' ? fallback.slice(0, 80) : '';
}

function markOnline(socket: Socket, playerId: string) {
  // O mesmo socket pode mudar de identidade (visitante → conta autenticada).
  // Remove primeiro a presença antiga para não ficar online com dois IDs.
  const previous = socket.data?.socialId;
  if (previous && previous !== playerId) {
    const oldSet = online.get(previous);
    if (oldSet) {
      oldSet.delete(socket.id);
      if (oldSet.size === 0) online.delete(previous);
    }
  }
  let set = online.get(playerId);
  if (!set) {
    set = new Set();
    online.set(playerId, set);
  }
  set.add(socket.id);
  socket.data.socialId = playerId;
}

function markOffline(socket: Socket) {
  const id = socket.data?.socialId || socket.data?.playerId;
  if (!id) return;
  const set = online.get(id);
  if (set) {
    set.delete(socket.id);
    if (set.size === 0) online.delete(id);
  }
}

function finishCall(
  io: SocketIOServer,
  call: PendingCall,
  status: SocialCallLog['status'],
  durationOverride?: number
) {
  const end = Date.now();
  const duration =
    typeof durationOverride === 'number' && durationOverride >= 0
      ? Math.min(6 * 60 * 60 * 1000, Math.round(durationOverride))
      : call.accepted
      ? Math.max(0, end - (call.acceptedAt || call.startedAt))
      : 0;
  const log: SocialCallLog = {
    id: call.id,
    from: call.from,
    to: call.to,
    at: call.startedAt,
    duration,
    status: call.accepted ? (status === 'missed' ? 'completed' : status) : status,
  };
  store.calls.push(log);
  pendingCalls.delete(call.id);
  trim();
  saveSoon();
  return log;
}

/** Regista os handlers Socket.IO do telemóvel social. */
export function registerSocialSockets(io: SocketIOServer) {
  load();

  io.on('connection', (socket: Socket) => {
    socket.on('social:hello', (payload: any) => {
      const id = socketPlayerId(socket, payload?.id);
      if (!id) return;
      ensureProfile(id, payload?.name, payload?.citizenId || id, payload?.avatar);
      markOnline(socket, id);
      socket.emit('social:state', socialStateFor(id));
      broadcastOnline(io);
    });

    socket.on('social:friend-request', (payload: any) => {
      const from = socketPlayerId(socket);
      const to = String(payload?.to || '').slice(0, 80);
      if (!from || !to || from === to) return;
      ensureProfile(from);
      ensureProfile(to, payload?.toName || 'Cidadão Blue');
      if (isFriend(from, to)) {
        socket.emit('social:error', { message: 'Já são amigos.' });
        return;
      }
      if (store.requests.some((r) => r.from === from && r.to === to)) {
        socket.emit('social:error', { message: 'Pedido de amizade já enviado.' });
        return;
      }
      const reciprocal = store.requests.find((r) => r.from === to && r.to === from);
      if (reciprocal) {
        addFriend(from, to);
        emitTo(io, to, 'social:friend', { friend: profileOf(from) });
        socket.emit('social:friend', { friend: profileOf(to) });
        sendState(io, from);
        sendState(io, to);
        return;
      }
      const req: SocialFriendRequest = {
        id: crypto.randomUUID(),
        from,
        to,
        at: Date.now(),
      };
      store.requests.push(req);
      trim();
      saveSoon();
      emitTo(io, to, 'social:request', { ...req, fromProfile: profileOf(from) });
      socket.emit('social:request:sent', { ...req, toProfile: profileOf(to) });
    });

    socket.on('social:friend-accept', (payload: any) => {
      const me = socketPlayerId(socket);
      const from = String(payload?.from || '').slice(0, 80);
      if (!me || !from || me === from) return;
      const req = store.requests.find((r) => r.from === from && r.to === me);
      if (!req) {
        socket.emit('social:error', { message: 'Pedido de amizade já não existe.' });
        return;
      }
      addFriend(from, me);
      emitTo(io, from, 'social:friend', { friend: profileOf(me) });
      socket.emit('social:friend', { friend: profileOf(from) });
      sendState(io, me);
      sendState(io, from);
    });

    socket.on('social:friend-remove', (payload: any) => {
      const me = socketPlayerId(socket);
      const other = String(payload?.id || '').slice(0, 80);
      if (!me || !other) return;
      removeFriend(me, other);
      emitTo(io, other, 'social:friend:removed', { id: me });
      socket.emit('social:friend:removed', { id: other });
      sendState(io, me);
      sendState(io, other);
    });

    socket.on('social:dm', (payload: any) => {
      const from = socketPlayerId(socket);
      const to = String(payload?.to || '').slice(0, 80);
      const text = String(payload?.text || '').trim().slice(0, 1000);
      if (!from || !to || from === to || !text) return;
      ensureProfile(from);
      ensureProfile(to, payload?.toName || 'Cidadão Blue');
      const message: SocialMessage = {
        id: crypto.randomUUID(),
        from,
        to,
        text,
        at: Date.now(),
        read: false,
      };
      store.messages.push(message);
      trim();
      saveSoon();
      emitTo(io, to, 'social:dm', message);
      socket.emit('social:dm:sent', message);
      if (isOnline(to)) {
        // atualiza o badge do destinatário noutras abas
        sendState(io, to);
      }
    });

    socket.on('social:read', (payload: any) => {
      const me = socketPlayerId(socket);
      const from = String(payload?.from || '').slice(0, 80);
      if (!me || !from) return;
      let changed = false;
      for (const m of store.messages) {
        if (m.from === from && m.to === me && !m.read) {
          m.read = true;
          changed = true;
        }
      }
      if (changed) saveSoon();
      socket.emit('social:read:ack', { from });
    });

    // ——— Chamadas de voz (sinalização WebRTC) ———
    socket.on('call:invite', (payload: any) => {
      const from = socketPlayerId(socket);
      const to = String(payload?.to || '').slice(0, 80);
      if (!from || !to || from === to) return;
      ensureProfile(from);
      ensureProfile(to, payload?.toName || 'Cidadão Blue');
      if (!isOnline(to)) {
        socket.emit('social:error', { message: 'Esse cidadão não está online agora.' });
        return;
      }
      // Uma chamada ativa por jogador — termina a anterior
      for (const c of pendingCalls.values()) {
        if (c.from === from || c.to === from || c.from === to || c.to === to) {
          finishCall(io, c, 'cancelled');
          emitTo(io, c.from, 'call:ended', { callId: c.id, duration: 0, reason: 'replaced' });
          emitTo(io, c.to, 'call:ended', { callId: c.id, duration: 0, reason: 'replaced' });
        }
      }
      const call: PendingCall = {
        id: crypto.randomUUID(),
        from,
        to,
        startedAt: Date.now(),
        accepted: false,
        video: Boolean(payload?.video),
      };
      pendingCalls.set(call.id, call);
      emitTo(io, to, 'call:incoming', {
        callId: call.id,
        from: profileOf(from),
        video: call.video,
      });
      socket.emit('call:ringing', { callId: call.id, to: profileOf(to), video: call.video });
    });

    socket.on('call:accept', (payload: any) => {
      const me = socketPlayerId(socket);
      const call = pendingCalls.get(String(payload?.callId || ''));
      if (!me || !call || call.to !== me || call.accepted) return;
      call.accepted = true;
      call.acceptedAt = Date.now();
      emitTo(io, call.from, 'call:accepted', {
        callId: call.id,
        by: profileOf(me),
        startedAt: call.acceptedAt,
      });
      emitTo(io, call.to, 'call:accepted', {
        callId: call.id,
        by: profileOf(call.from),
        startedAt: call.acceptedAt,
      });
    });

    socket.on('call:reject', (payload: any) => {
      const me = socketPlayerId(socket);
      const call = pendingCalls.get(String(payload?.callId || ''));
      if (!me || !call || call.to !== me) return;
      finishCall(io, call, 'declined');
      emitTo(io, call.from, 'call:rejected', { callId: call.id, by: profileOf(me) });
      emitTo(io, call.to, 'call:rejected', { callId: call.id, by: profileOf(call.from) });
    });

    socket.on('call:signal', (payload: any) => {
      const me = socketPlayerId(socket);
      const call = pendingCalls.get(String(payload?.callId || ''));
      if (!me || !call || !call.accepted) return;
      const peer = call.from === me ? call.to : call.to === me ? call.from : '';
      if (!peer) return;
      emitTo(io, peer, 'call:signal', {
        callId: call.id,
        from: me,
        data: payload?.data,
      });
    });

    socket.on('call:end', (payload: any) => {
      const me = socketPlayerId(socket);
      const call = pendingCalls.get(String(payload?.callId || ''));
      if (!me || !call || (call.from !== me && call.to !== me)) return;
      const log = finishCall(
        io,
        call,
        call.accepted ? 'completed' : 'missed',
        Number(payload?.duration) || undefined
      );
      emitTo(io, call.from, 'call:ended', {
        callId: call.id,
        duration: log.duration,
        reason: 'ended',
        by: me,
      });
      emitTo(io, call.to, 'call:ended', {
        callId: call.id,
        duration: log.duration,
        reason: 'ended',
        by: me,
      });
    });

    socket.on('disconnect', () => {
      const id = socket.data?.socialId || socket.data?.playerId;
      markOffline(socket);
      if (!id) return;
      for (const call of Array.from(pendingCalls.values())) {
        if (call.from === id || call.to === id) {
          const log = finishCall(io, call, call.accepted ? 'completed' : 'missed');
          emitTo(io, call.from, 'call:ended', {
            callId: call.id,
            duration: log.duration,
            reason: 'offline',
          });
          emitTo(io, call.to, 'call:ended', {
            callId: call.id,
            duration: log.duration,
            reason: 'offline',
          });
        }
      }
      if (!isOnline(id)) broadcastOnline(io);
    });
  });
}

/** Chamado quando o jogador entra no mundo (join) para ligar a identidade social. */
export function socialPlayerJoined(
  io: SocketIOServer,
  socket: Socket,
  player: { id: string; name: string }
) {
  load();
  ensureProfile(player.id, player.name, player.id);
  markOnline(socket, player.id);
  socket.emit('social:state', socialStateFor(player.id));
  broadcastOnline(io);
}

/** Número curto de extensão do cidadão (usado no teclado do telemóvel). */
export function extensionFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return String(100 + (hash % 900));
}
