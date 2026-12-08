// src/net/socket.ts
// Lightweight multiplayer client for Blue World (Socket.IO).
// Provides connection, presence, movement sync, chat and the Blue Phone
// social layer (friends, direct messages and WebRTC call signalling).

import { io, Socket } from 'socket.io-client';
import { socketUrl } from '../config/server';

export interface RemotePlayer {
  id: string;
  name: string;
  cityId: string;
  x: number;
  z: number;
  rot: number;
  mode: string;
  lastSeen: number;
}

export type SocialProfile = {
  id: string;
  name: string;
  citizenId: string;
  avatar?: string;
  online?: boolean;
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

export type SocialState = {
  me: SocialProfile | null;
  friends: SocialProfile[];
  requests: SocialFriendRequest[];
  messages: SocialMessage[];
  calls: SocialCallLog[];
  online: SocialProfile[];
  serverTime: number;
};

type MoveHandler = (p: { id: string; x: number; z: number; rot: number; mode?: string }) => void;
type JoinHandler = (p: RemotePlayer) => void;
type LeaveHandler = (id: string) => void;
type ChatHandler = (m: { playerId: string; name: string; text: string; ts: number }) => void;

export class BlueWorldSocket {
  private socket: Socket | null = null;
  private url: string;
  private reconnectTimer: any = null;
  private joined = false;
  private pendingJoin: any = null;
  private pendingSocialHello: any = null;

  onPlayers: (players: RemotePlayer[]) => void = () => {};
  onPlayerJoined: JoinHandler = () => {};
  onPlayerMoved: MoveHandler = () => {};
  onPlayerLeft: LeaveHandler = () => {};
  onChat: ChatHandler = () => {};
  onWelcome: (info: any) => void = () => {};
  onNewcomer: (p: { id: string; name: string; cityId: string; citizenId: string; totalCitizens: number; firstEver: boolean; at: number }) => void = () => {};
  onConnect: () => void = () => {};
  onDisconnect: () => void = () => {};

  // ——— Telemóvel social ———
  onSocialState: (s: SocialState) => void = () => {};
  onSocialOnline: (online: SocialProfile[]) => void = () => {};
  onSocialDm: (m: SocialMessage) => void = () => {};
  onSocialDmSent: (m: SocialMessage) => void = () => {};
  onSocialRequest: (r: SocialFriendRequest) => void = () => {};
  onSocialRequestSent: (r: SocialFriendRequest & { toProfile?: SocialProfile }) => void = () => {};
  onSocialFriend: (p: { friend: SocialProfile | null }) => void = () => {};
  onSocialFriendRemoved: (p: { id: string }) => void = () => {};
  onSocialError: (p: { message: string }) => void = () => {};
  onSocialReadAck: (p: { from: string }) => void = () => {};

  // ——— Chamadas ———
  onCallIncoming: (p: { callId: string; from: SocialProfile; video: boolean }) => void = () => {};
  onCallRinging: (p: { callId: string; to: SocialProfile; video: boolean }) => void = () => {};
  onCallAccepted: (p: { callId: string; by: SocialProfile; startedAt: number }) => void = () => {};
  onCallRejected: (p: { callId: string; by: SocialProfile }) => void = () => {};
  onCallEnded: (p: { callId: string; duration: number; reason: string; by?: string }) => void = () => {};
  onCallSignal: (p: { callId: string; from: string; data: any }) => void = () => {};

  // ——— Voz de proximidade ———
  onVoiceChunk: (p: {
    playerId: string;
    name?: string;
    x?: number;
    z?: number;
    seq?: number;
    data: string;
  }) => void = () => {};
  onVoiceState: (p: { playerId: string; name?: string; talking: boolean }) => void = () => {};

  constructor(url?: string) {
    this.url = url || socketUrl();
  }

  connect() {
    if (this.socket && this.socket.connected) return;
    this.socket = io(this.url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });

    this.socket.on('connect', () => {
      this.onConnect();
      if (this.pendingJoin) {
        this.socket?.emit('join', this.pendingJoin);
        this.joined = true;
      }
      if (this.pendingSocialHello) {
        this.socket?.emit('social:hello', this.pendingSocialHello);
      }
    });

    this.socket.on('disconnect', () => {
      this.onDisconnect();
      this.joined = false;
    });

    this.socket.on('world:welcome', (info) => this.onWelcome(info));
    this.socket.on('world:newcomer', (p) => this.onNewcomer(p));
    this.socket.on('players:snapshot', (players: RemotePlayer[]) => this.onPlayers(players));
    this.socket.on('player:joined', (p: RemotePlayer) => this.onPlayerJoined(p));
    this.socket.on('player:moved', (m: any) => this.onPlayerMoved(m));
    this.socket.on('player:left', (m: any) => this.onPlayerLeft(m.id));
    this.socket.on('chat:message', (m: any) => this.onChat(m));

    // Telemóvel social
    this.socket.on('social:state', (s: SocialState) => this.onSocialState(s));
    this.socket.on('social:online', (online: SocialProfile[]) => this.onSocialOnline(online));
    this.socket.on('social:dm', (m: SocialMessage) => this.onSocialDm(m));
    this.socket.on('social:dm:sent', (m: SocialMessage) => this.onSocialDmSent(m));
    this.socket.on('social:request', (r: SocialFriendRequest) => this.onSocialRequest(r));
    this.socket.on('social:request:sent', (r: any) => this.onSocialRequestSent(r));
    this.socket.on('social:friend', (p: any) => this.onSocialFriend(p));
    this.socket.on('social:friend:removed', (p: any) => this.onSocialFriendRemoved(p));
    this.socket.on('social:error', (p: any) => this.onSocialError(p));
    this.socket.on('social:read:ack', (p: any) => this.onSocialReadAck(p));

    // Chamadas WebRTC
    this.socket.on('call:incoming', (p: any) => this.onCallIncoming(p));
    this.socket.on('call:ringing', (p: any) => this.onCallRinging(p));
    this.socket.on('call:accepted', (p: any) => this.onCallAccepted(p));
    this.socket.on('call:rejected', (p: any) => this.onCallRejected(p));
    this.socket.on('call:ended', (p: any) => this.onCallEnded(p));
    this.socket.on('call:signal', (p: any) => this.onCallSignal(p));

    // Voz de proximidade (PCM relay pela cidade)
    this.socket.on('voice:chunk', (p: any) => this.onVoiceChunk(p));
    this.socket.on('voice:state', (p: any) => this.onVoiceState(p));
  }

  join(payload: { playerId: string; name: string; cityId: string; x?: number; z?: number }) {
    this.pendingJoin = payload;
    if (this.socket && this.socket.connected) {
      this.socket.emit('join', payload);
      this.joined = true;
    }
  }

  socialHello(payload: { id: string; name?: string; citizenId?: string; avatar?: string }) {
    this.pendingSocialHello = payload;
    if (this.socket && this.socket.connected) {
      this.socket.emit('social:hello', payload);
    }
  }

  move(payload: { playerId: string; x: number; z: number; rot: number; mode?: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('move', payload);
  }

  chat(payload: { playerId: string; name: string; cityId: string; text: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('chat', payload);
  }

  action(payload: { playerId: string; cityId: string; type: string; data?: any }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('action', payload);
  }

  // ——— Amigos ———
  friendRequest(payload: { to: string; toName?: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('social:friend-request', payload);
  }

  friendAccept(payload: { from: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('social:friend-accept', payload);
  }

  friendRemove(payload: { id: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('social:friend-remove', payload);
  }

  // ——— Mensagens diretas ———
  dm(payload: { to: string; text: string; toName?: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('social:dm', payload);
  }

  markRead(payload: { from: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('social:read', payload);
  }

  // ——— Chamadas ———
  callInvite(payload: { to: string; toName?: string; video?: boolean }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('call:invite', payload);
  }

  callAccept(payload: { callId: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('call:accept', payload);
  }

  callReject(payload: { callId: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('call:reject', payload);
  }

  callSignal(payload: { callId: string; data: any }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('call:signal', payload);
  }

  callEnd(payload: { callId: string; duration?: number }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('call:end', payload);
  }

  // ——— Voz de proximidade ———
  voiceChunk(payload: { seq: number; data: string }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('voice:chunk', payload);
  }

  voiceState(payload: { talking: boolean }) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit('voice:state', payload);
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.joined = false;
  }

  get connected() {
    return !!this.socket && this.socket.connected;
  }
}

// Singleton instance for the app
export const blueWorldSocket = new BlueWorldSocket();
