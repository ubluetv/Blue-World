// src/net/socialStore.ts
// Estado reativo do telemóvel Blue World: amigos, pedidos, mensagens e chamadas.
// Os dados vivem no servidor (data/social.json); este store é apenas a vista
// local sincronizada por Socket.IO.

import { useSyncExternalStore } from 'react';
import {
  blueWorldSocket,
  type SocialCallLog,
  type SocialFriendRequest,
  type SocialMessage,
  type SocialProfile,
} from './socket';

export type SocialSnapshot = {
  me: SocialProfile | null;
  friends: SocialProfile[];
  requests: SocialFriendRequest[];
  messages: SocialMessage[];
  calls: SocialCallLog[];
  online: SocialProfile[];
  connected: boolean;
  error: string | null;
  initialized: boolean;
};

const initial: SocialSnapshot = {
  me: null,
  friends: [],
  requests: [],
  messages: [],
  calls: [],
  online: [],
  connected: false,
  error: null,
  initialized: false,
};

let snapshot: SocialSnapshot = initial;
const listeners = new Set<() => void>();
let wired = false;
let errorTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function set(patch: Partial<SocialSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

function sortMessages(messages: SocialMessage[]) {
  return [...messages].sort((a, b) => a.at - b.at).slice(-600);
}

function upsertMessage(message: SocialMessage) {
  const exists = snapshot.messages.some((m) => m.id === message.id);
  const messages = exists
    ? snapshot.messages.map((m) => (m.id === message.id ? message : m))
    : [...snapshot.messages, message];
  set({ messages: sortMessages(messages) });
}

function upsertFriend(friend: SocialProfile | null) {
  if (!friend?.id) return;
  const exists = snapshot.friends.some((f) => f.id === friend.id);
  set({
    friends: exists
      ? snapshot.friends.map((f) => (f.id === friend.id ? { ...f, ...friend } : f))
      : [...snapshot.friends, friend],
  });
}

function showError(message: string) {
  set({ error: message });
  if (errorTimer) clearTimeout(errorTimer);
  errorTimer = setTimeout(() => set({ error: null }), 4500);
}

/** Liga os handlers do Socket.IO. Idempotente — chamar uma vez no arranque. */
export function initSocialStore() {
  if (wired) return;
  wired = true;

  blueWorldSocket.onSocialState = (state) => {
    set({
      me: state.me,
      friends: state.friends || [],
      requests: state.requests || [],
      messages: sortMessages(state.messages || []),
      calls: state.calls || [],
      online: state.online || [],
      connected: true,
      initialized: true,
    });
  };

  blueWorldSocket.onSocialOnline = (online) => set({ online: online || [] });
  blueWorldSocket.onSocialDm = (message) => upsertMessage(message);
  blueWorldSocket.onSocialDmSent = (message) => upsertMessage(message);
  blueWorldSocket.onSocialRequest = (request) => {
    if (snapshot.requests.some((r) => r.id === request.id)) return;
    set({ requests: [...snapshot.requests, request] });
  };
  // O pedido enviado não entra na lista de recebidos; o servidor confirma
  // com 'social:request:sent' e o estado completo chega em 'social:state'.
  blueWorldSocket.onSocialRequestSent = () => {};
  blueWorldSocket.onSocialFriend = ({ friend }) => {
    if (!friend) return;
    upsertFriend(friend);
    set({ requests: snapshot.requests.filter((r) => r.from !== friend.id) });
  };
  blueWorldSocket.onSocialFriendRemoved = ({ id }) => {
    set({
      friends: snapshot.friends.filter((f) => f.id !== id),
      requests: snapshot.requests.filter((r) => r.from !== id),
    });
  };
  blueWorldSocket.onSocialError = ({ message }) => showError(message || 'Ação indisponível.');
  blueWorldSocket.onSocialReadAck = ({ from }) => {
    if (!snapshot.me) return;
    set({
      messages: snapshot.messages.map((m) =>
        m.from === from && m.to === snapshot.me!.id ? { ...m, read: true } : m
      ),
    });
  };
  blueWorldSocket.onDisconnect = () => set({ connected: false });
}

export function subscribeSocial(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSocialSnapshot() {
  return snapshot;
}

export function useSocial(): SocialSnapshot {
  return useSyncExternalStore(subscribeSocial, getSocialSnapshot, getSocialSnapshot);
}

/** Número de mensagens não lidas (badge do telemóvel). */
export function unreadCount(s: SocialSnapshot = snapshot) {
  if (!s.me) return 0;
  return s.messages.filter((m) => m.to === s.me!.id && !m.read).length;
}

export function conversationWith(contactId: string, s: SocialSnapshot = snapshot) {
  if (!s.me) return [];
  return s.messages.filter(
    (m) =>
      (m.from === s.me!.id && m.to === contactId) ||
      (m.from === contactId && m.to === s.me!.id)
  );
}

export function contactById(id: string, s: SocialSnapshot = snapshot): SocialProfile | null {
  if (s.me?.id === id) return s.me;
  return (
    s.friends.find((f) => f.id === id) ||
    s.online.find((p) => p.id === id) ||
    null
  );
}

export function sendDirectMessage(to: string, text: string, toName?: string) {
  const trimmed = text.trim();
  if (!trimmed || !to) return;
  blueWorldSocket.dm({ to, text: trimmed, toName });
}

export function sendFriendRequest(to: string, toName?: string) {
  if (!to) return;
  blueWorldSocket.friendRequest({ to, toName });
}

export function acceptFriendRequest(from: string) {
  if (!from) return;
  blueWorldSocket.friendAccept({ from });
}

export function removeFriend(id: string) {
  if (!id) return;
  blueWorldSocket.friendRemove({ id });
}

export function markConversationRead(from: string) {
  if (!from || !snapshot.me) return;
  const hasUnread = snapshot.messages.some(
    (m) => m.from === from && m.to === snapshot.me!.id && !m.read
  );
  if (!hasUnread) return;
  set({
    messages: snapshot.messages.map((m) =>
      m.from === from && m.to === snapshot.me!.id ? { ...m, read: true } : m
    ),
  });
  blueWorldSocket.markRead({ from });
}
