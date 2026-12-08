/**
 * proximityVoice — voz de proximidade do Blue World.
 *
 * Segura **V** (ou o botão 🎙️ no telemóvel) para falar. O áudio é capturado
 * em PCM 16 kHz, enviado pelo Socket.IO para a cidade e reproduzido pelos
 * cidadãos que estiverem perto. O volume baixa com a distância.
 *
 * Não substitui as chamadas do telemóvel: é conversa de rua, sem precisar
 * de aceitar chamada. O servidor nunca guarda o áudio.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { blueWorldSocket } from './socket';
import { worldBus } from '../game3d/worldBus';

export type ProximityVoiceSnapshot = {
  supported: boolean;
  micReady: boolean;
  talking: boolean;
  error: string | null;
  remoteSpeakers: number;
};

const initial: ProximityVoiceSnapshot = {
  supported: typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  micReady: false,
  talking: false,
  error: null,
  remoteSpeakers: 0,
};

let snapshot = initial;
const listeners = new Set<() => void>();
let wired = false;

let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let source: MediaStreamAudioSourceNode | null = null;
let processor: ScriptProcessorNode | null = null;
let zero: GainNode | null = null;
let wantTalking = false;
let seq = 0;
let playbackAt = 0;
const remote = new Map<string, { name: string; lastAt: number }>();
let remoteTimer: ReturnType<typeof setInterval> | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function set(patch: Partial<ProximityVoiceSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

function refreshRemoteCount() {
  const now = Date.now();
  for (const [id, info] of remote) {
    if (now - info.lastAt > 1100) remote.delete(id);
  }
  if (snapshot.remoteSpeakers !== remote.size) set({ remoteSpeakers: remote.size });
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function audioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (window as any).AudioContext || (window as any).webkitAudioContext || null;
}

async function ensureMic(): Promise<void> {
  if (stream && ctx) {
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    return;
  }
  const Ctor = audioContextCtor();
  if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Este navegador não permite microfone.');
  }

  stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
    },
    video: false,
  });

  ctx = new Ctor();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  source = ctx.createMediaStreamSource(stream);
  processor = ctx.createScriptProcessor(4096, 1, 1);
  zero = ctx.createGain();
  zero.gain.value = 0;

  const ratio = Math.max(1, ctx.sampleRate / 16000);
  const outLen = Math.max(1, Math.floor(4096 / ratio));
  processor.onaudioprocess = (event) => {
    if (!wantTalking || !snapshot.talking) return;
    const input = event.inputBuffer.getChannelData(0);
    const pcm = new Int16Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const src = Math.min(input.length - 1, Math.floor(i * ratio));
      const v = Math.max(-1, Math.min(1, input[src] || 0));
      pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    if (!blueWorldSocket.connected) return;
    blueWorldSocket.voiceChunk({
      seq: seq++,
      data: bytesToBase64(new Uint8Array(pcm.buffer)),
    });
  };

  source.connect(processor);
  processor.connect(zero);
  zero.connect(ctx.destination);
  set({ micReady: true, error: null });
}

function playbackContext(): AudioContext | null {
  const Ctor = audioContextCtor();
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

function playRemoteChunk(payload: {
  playerId: string;
  name?: string;
  x?: number;
  z?: number;
  data: string;
}) {
  if (!payload?.data) return;
  const dx = (payload.x ?? worldBus.playerX) - worldBus.playerX;
  const dz = (payload.z ?? worldBus.playerZ) - worldBus.playerZ;
  const distance = Math.hypot(dx, dz);
  if (distance > 60) return;

  const bytes = base64ToBytes(payload.data);
  if (bytes.byteLength < 4) return;
  const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const audio = playbackContext();
  if (!audio) return;

  const buffer = audio.createBuffer(1, pcm.length, 16000);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 0x8000;

  const src = audio.createBufferSource();
  src.buffer = buffer;
  const gain = audio.createGain();
  const closeness = Math.max(0, 1 - distance / 60);
  gain.gain.value = Math.max(0.035, Math.pow(closeness, 1.6));
  src.connect(gain);
  gain.connect(audio.destination);

  const now = audio.currentTime;
  if (playbackAt < now + 0.04) playbackAt = now + 0.06;
  if (playbackAt > now + 0.65) playbackAt = now + 0.08; // salta atrasos grandes
  src.start(playbackAt);
  playbackAt += buffer.duration;

  remote.set(payload.playerId, { name: payload.name || 'Cidadão', lastAt: Date.now() });
  if (!remoteTimer) {
    remoteTimer = setInterval(refreshRemoteCount, 500);
  }
}

/** Liga os handlers de voz. Idempotente. */
export function initProximityVoice() {
  if (wired || typeof window === 'undefined') return;
  wired = true;

  blueWorldSocket.onVoiceChunk = (payload) => {
    try {
      playRemoteChunk(payload);
    } catch {}
  };
  blueWorldSocket.onVoiceState = ({ playerId, name, talking }) => {
    if (talking) {
      remote.set(playerId, { name: name || 'Cidadão', lastAt: Date.now() });
      if (!remoteTimer) remoteTimer = setInterval(refreshRemoteCount, 500);
    } else {
      remote.delete(playerId);
    }
    refreshRemoteCount();
  };
  window.addEventListener('beforeunload', () => stopProximityVoice());
}

export async function beginProximityTalk(): Promise<void> {
  if (wantTalking) return;
  wantTalking = true;
  set({ error: null });
  try {
    await ensureMic();
    if (!wantTalking) return;
    set({ talking: true });
    blueWorldSocket.voiceState({ talking: true });
  } catch (err: any) {
    wantTalking = false;
    set({ talking: false, error: err?.message || 'Microfone indisponível.' });
  }
}

export function endProximityTalk(): void {
  if (!wantTalking && !snapshot.talking) return;
  wantTalking = false;
  if (snapshot.talking) blueWorldSocket.voiceState({ talking: false });
  set({ talking: false });
}

export function stopProximityVoice(): void {
  wantTalking = false;
  if (snapshot.talking) blueWorldSocket.voiceState({ talking: false });
  set({ talking: false, micReady: false });
  try { processor?.disconnect(); } catch {}
  try { source?.disconnect(); } catch {}
  try { zero?.disconnect(); } catch {}
  try { stream?.getTracks().forEach((track) => track.stop()); } catch {}
  try { void ctx?.close(); } catch {}
  processor = null;
  source = null;
  zero = null;
  stream = null;
  ctx = null;
}

export function subscribeProximityVoice(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProximityVoiceSnapshot() {
  return snapshot;
}

export function useProximityVoice(): ProximityVoiceSnapshot {
  useEffect(() => {
    initProximityVoice();
  }, []);
  return useSyncExternalStore(
    subscribeProximityVoice,
    getProximityVoiceSnapshot,
    getProximityVoiceSnapshot
  );
}
