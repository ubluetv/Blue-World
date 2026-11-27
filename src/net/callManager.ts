// src/net/callManager.ts
// Chamadas de voz diretas entre cidadãos do Blue World.
// A sinalização passa pelo Socket.IO; o áudio vai direto entre os navegadores
// por WebRTC (STUN público). Se o microfone não estiver disponível, a chamada
// continua em modo "só ouvir", sem bloquear o jogador.

import { useSyncExternalStore } from 'react';
import { blueWorldSocket, type SocialProfile } from './socket';
import { sound } from '../utils/audio';

export type CallStatus = 'idle' | 'ringing' | 'incoming' | 'connecting' | 'active' | 'ended';

export type CallSnapshot = {
  status: CallStatus;
  callId: string | null;
  peer: SocialProfile | null;
  direction: 'outgoing' | 'incoming' | null;
  startedAt: number;
  muted: boolean;
  error: string | null;
  remoteStream: MediaStream | null;
  localStream: MediaStream | null;
  micError: boolean;
  /** chamada com vídeo (câmara) */
  video: boolean;
  cameraOn: boolean;
};

const initial: CallSnapshot = {
  status: 'idle',
  callId: null,
  peer: null,
  direction: null,
  startedAt: 0,
  muted: false,
  error: null,
  remoteStream: null,
  localStream: null,
  micError: false,
  video: false,
  cameraOn: false,
};

let snapshot: CallSnapshot = initial;
const listeners = new Set<() => void>();
let wired = false;

let pc: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;
let peerPromise: Promise<RTCPeerConnection> | null = null;
let pendingSignals: any[] = [];
let pendingCandidates: RTCIceCandidateInit[] = [];
let endTimer: ReturnType<typeof setTimeout> | null = null;
let ringTimer: ReturnType<typeof setInterval> | null = null;

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

function emit() {
  listeners.forEach((listener) => listener());
}

function set(patch: Partial<CallSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

function stopRing() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
}

function startRing() {
  stopRing();
  sound.playChime();
  ringTimer = setInterval(() => sound.playChime(), 2400);
}

function cleanupPeer() {
  stopRing();
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
  }
  if (pc) {
    try {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
    } catch {}
    pc = null;
  }
  peerPromise = null;
  pendingSignals = [];
  pendingCandidates = [];
}

function resetSoon() {
  if (endTimer) clearTimeout(endTimer);
  endTimer = setTimeout(() => {
    if (snapshot.status === 'ended') set({ ...initial });
  }, 3200);
}

function finish(error: string | null = null) {
  cleanupPeer();
  set({
    status: 'ended',
    error,
    remoteStream: null,
    localStream: null,
    muted: false,
    cameraOn: false,
  });
  resetSoon();
}

async function ensurePeer(): Promise<RTCPeerConnection> {
  if (pc) return pc;
  if (peerPromise) return peerPromise;

  peerPromise = (async () => {
    const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc = conn;

    conn.onicecandidate = (event) => {
      if (!event.candidate || !snapshot.callId) return;
      blueWorldSocket.callSignal({
        callId: snapshot.callId,
        data: { type: 'candidate', candidate: event.candidate.toJSON() },
      });
    };

    conn.ontrack = (event) => {
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      set({ remoteStream: stream });
    };

    conn.onconnectionstatechange = () => {
      if (!pc) return;
      if (pc.connectionState === 'connected') {
        stopRing();
        set({
          status: 'active',
          startedAt: snapshot.startedAt || Date.now(),
          error: null,
        });
      } else if (pc.connectionState === 'failed') {
        finish('A ligação de voz falhou. Tenta outra vez.');
      }
    };

    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        const wantVideo = snapshot.video;
        const audioConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
        try {
          localStream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: wantVideo
              ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }
              : false,
          });
          localStream.getTracks().forEach((track) => conn.addTrack(track, localStream!));
          const hasVideo = localStream.getVideoTracks().length > 0;
          set({ localStream, cameraOn: hasVideo });
          if (wantVideo && !hasVideo) {
            try { conn.addTransceiver('video', { direction: 'recvonly' }); } catch {}
          }
        } catch (mediaError) {
          if (wantVideo) {
            // Câmara indisponível: tenta pelo menos o microfone e recebe vídeo.
            try {
              localStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
              localStream.getTracks().forEach((track) => conn.addTrack(track, localStream!));
              try { conn.addTransceiver('video', { direction: 'recvonly' }); } catch {}
              set({ localStream, cameraOn: false });
              return conn;
            } catch {}
          }
          throw mediaError;
        }
      } else {
        throw new Error('getUserMedia indisponível');
      }
    } catch {
      // Sem microfone: continua a receber áudio (modo "só ouvir").
      set({ micError: true, cameraOn: false });
      try {
        conn.addTransceiver('audio', { direction: 'recvonly' });
        if (snapshot.video) conn.addTransceiver('video', { direction: 'recvonly' });
      } catch {}
    }

    return conn;
  })();

  return peerPromise;
}

async function flushPending() {
  const conn = await ensurePeer();
  if (!conn.remoteDescription) return;
  while (pendingCandidates.length) {
    const candidate = pendingCandidates.shift();
    if (candidate) {
      try {
        await conn.addIceCandidate(candidate);
      } catch {}
    }
  }
}

async function handleSignal(data: any) {
  if (!data || !snapshot.callId) return;
  const conn = await ensurePeer();

  if (data.type === 'offer' && data.sdp) {
    await conn.setRemoteDescription(new RTCSessionDescription(data.sdp));
    const answer = await conn.createAnswer();
    await conn.setLocalDescription(answer);
    blueWorldSocket.callSignal({
      callId: snapshot.callId,
      data: { type: 'answer', sdp: conn.localDescription },
    });
    await flushPending();
    return;
  }

  if (data.type === 'answer' && data.sdp) {
    await conn.setRemoteDescription(new RTCSessionDescription(data.sdp));
    await flushPending();
    return;
  }

  if (data.type === 'candidate' && data.candidate) {
    if (conn.remoteDescription) {
      try {
        await conn.addIceCandidate(data.candidate);
      } catch {}
    } else {
      pendingCandidates.push(data.candidate);
    }
  }
}

/** Liga os handlers de chamadas. Idempotente. */
export function initCallManager() {
  if (wired) return;
  wired = true;

  blueWorldSocket.onCallIncoming = ({ callId, from, video }) => {
    // Uma chamada nova substitui a anterior no servidor.
    if (snapshot.status !== 'idle' && snapshot.status !== 'ended') cleanupPeer();
    if (endTimer) clearTimeout(endTimer);
    set({
      status: 'incoming',
      callId,
      peer: from,
      direction: 'incoming',
      startedAt: 0,
      error: null,
      remoteStream: null,
      localStream: null,
      muted: false,
      micError: false,
      video: Boolean(video),
      cameraOn: false,
    });
    startRing();
  };

  blueWorldSocket.onCallRinging = ({ callId, to, video }) => {
    if (endTimer) clearTimeout(endTimer);
    set({
      status: 'ringing',
      callId,
      peer: to,
      direction: 'outgoing',
      startedAt: 0,
      error: null,
      remoteStream: null,
      localStream: null,
      micError: false,
      video: Boolean(video),
      cameraOn: false,
    });
    startRing();
  };

  blueWorldSocket.onCallAccepted = async ({ callId, by, startedAt }) => {
    stopRing();
    set({
      status: 'connecting',
      callId,
      peer: by || snapshot.peer,
      startedAt: startedAt || Date.now(),
    });
    if (snapshot.direction === 'outgoing') {
      try {
        const conn = await ensurePeer();
        const offer = await conn.createOffer();
        await conn.setLocalDescription(offer);
        blueWorldSocket.callSignal({
          callId,
          data: { type: 'offer', sdp: conn.localDescription },
        });
      } catch {
        finish('Não foi possível iniciar o áudio da chamada.');
      }
    } else {
      // O chamador envia a oferta; garantimos que o peer já existe.
      await ensurePeer();
    }
  };

  blueWorldSocket.onCallRejected = () => finish('Chamada recusada.');
  blueWorldSocket.onCallEnded = ({ reason, duration }) => {
    const message =
      reason === 'replaced'
        ? 'A chamada foi substituída por outra.'
        : reason === 'offline'
        ? 'O outro cidadão ficou offline.'
        : duration > 0
        ? null
        : 'Chamada terminada.';
    finish(message);
  };

  blueWorldSocket.onCallSignal = ({ callId, data }) => {
    if (!snapshot.callId || callId !== snapshot.callId) return;
    // Se o peer ainda não estiver pronto, guarda para processar depois.
    if (!pc) {
      pendingSignals.push(data);
      void ensurePeer().then(async () => {
        const queued = pendingSignals;
        pendingSignals = [];
        for (const item of queued) {
          try {
            await handleSignal(item);
          } catch {}
        }
      });
      return;
    }
    void handleSignal(data).catch(() => {
      finish('Falha ao estabelecer a chamada.');
    });
  };
}

export function subscribeCall(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCallSnapshot() {
  return snapshot;
}

export function useCall(): CallSnapshot {
  return useSyncExternalStore(subscribeCall, getCallSnapshot, getCallSnapshot);
}

/** Inicia uma chamada direta para outro cidadão (voz ou vídeo). */
export function callCitizen(peer: SocialProfile, video = false) {
  if (!peer?.id) return;
  if (snapshot.status === 'active' || snapshot.status === 'connecting' || snapshot.status === 'ringing') {
    set({ error: 'Já estás numa chamada.' });
    return;
  }
  cleanupPeer();
  if (endTimer) clearTimeout(endTimer);
  set({
    status: 'ringing',
    callId: null,
    peer,
    direction: 'outgoing',
    startedAt: 0,
    muted: false,
    error: null,
    remoteStream: null,
    localStream: null,
    micError: false,
    video,
    cameraOn: false,
  });
  blueWorldSocket.callInvite({ to: peer.id, toName: peer.name, video });
}

export async function acceptCall() {
  if (snapshot.status !== 'incoming' || !snapshot.callId) return;
  stopRing();
  set({ status: 'connecting' });
  blueWorldSocket.callAccept({ callId: snapshot.callId });
  await ensurePeer();
}

export function rejectCall() {
  if (!snapshot.callId) {
    finish(null);
    return;
  }
  blueWorldSocket.callReject({ callId: snapshot.callId });
  finish('Chamada recusada.');
}

export function endCall() {
  const duration =
    snapshot.startedAt > 0 ? Math.max(0, Date.now() - snapshot.startedAt) : 0;
  if (snapshot.callId) {
    blueWorldSocket.callEnd({ callId: snapshot.callId, duration });
  }
  finish(null);
}

export function toggleMute() {
  if (!localStream) {
    set({ micError: true });
    return;
  }
  const next = !snapshot.muted;
  localStream.getAudioTracks().forEach((track) => {
    track.enabled = !next;
  });
  set({ muted: next });
}

/** Liga/desliga a câmara durante uma videochamada. */
export function toggleCamera() {
  if (!snapshot.video) return;
  const tracks = localStream?.getVideoTracks() || [];
  if (!tracks.length) {
    set({ cameraOn: false, error: 'A câmara não está disponível neste dispositivo.' });
    return;
  }
  const next = !snapshot.cameraOn;
  tracks.forEach((track) => {
    track.enabled = next;
  });
  set({ cameraOn: next });
}
