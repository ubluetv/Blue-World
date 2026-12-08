/**
 * deviceProfile — deteção automática do dispositivo e da orientação.
 *
 * O objetivo é adaptar o Blue World a qualquer ecrã:
 *  • telemóvel / tablet / desktop;
 *  • retrato / horizontal;
 *  • toque / rato;
 *  • iOS / Android / Windows / macOS / Linux;
 *  • PWA instalada (standalone) e possibilidade de bloquear a orientação.
 *
 * O perfil é publicado em `document.documentElement.dataset` para o CSS poder
 * reagir sem JavaScript, e fica disponível em React via `useDeviceProfile()`.
 */
import { useEffect, useSyncExternalStore } from 'react';

export type DeviceKind = 'phone' | 'tablet' | 'desktop';
export type DeviceOrientation = 'portrait' | 'landscape';
export type DeviceOS = 'ios' | 'android' | 'windows' | 'mac' | 'linux' | 'other';

export type DeviceProfile = {
  kind: DeviceKind;
  orientation: DeviceOrientation;
  os: DeviceOS;
  touch: boolean;
  mobile: boolean;
  standalone: boolean;
  width: number;
  height: number;
  shortSide: number;
  pixelRatio: number;
  canFullscreen: boolean;
  canLockOrientation: boolean;
  updatedAt: number;
};

const FALLBACK: DeviceProfile = {
  kind: 'desktop',
  orientation: 'landscape',
  os: 'other',
  touch: false,
  mobile: false,
  standalone: false,
  width: 1280,
  height: 720,
  shortSide: 720,
  pixelRatio: 1,
  canFullscreen: false,
  canLockOrientation: false,
  updatedAt: 0,
};

function detectOS(ua: string): DeviceOS {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (/Windows/i.test(ua)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'mac';
  if (/Linux/i.test(ua)) return 'linux';
  return 'other';
}

function readProfile(): DeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return FALLBACK;

  const ua = navigator.userAgent || '';
  const maxTouch = navigator.maxTouchPoints || 0;
  const coarse = typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)').matches
    : false;
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
  // iPad moderno apresenta-se como Macintosh com touch.
  const iPad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && maxTouch > 1);
  const touch = coarse || (maxTouch > 0 && mobileUA);

  const width = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 0);
  const height = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 0);
  const screenW = Math.max(1, window.screen?.width || width);
  const screenH = Math.max(1, window.screen?.height || height);
  const shortSide = Math.min(screenW, screenH);

  let kind: DeviceKind = 'desktop';
  if (iPad) kind = 'tablet';
  else if (mobileUA) kind = shortSide >= 600 ? 'tablet' : 'phone';
  else if (touch && shortSide < 1100) kind = 'tablet';

  const portrait = typeof window.matchMedia === 'function'
    ? window.matchMedia('(orientation: portrait)').matches
    : height >= width;

  const so: any = typeof screen !== 'undefined' ? (screen as any).orientation : null;

  return {
    kind,
    orientation: portrait ? 'portrait' : 'landscape',
    os: detectOS(ua),
    touch,
    mobile: kind !== 'desktop',
    standalone:
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      (navigator as any).standalone === true,
    width,
    height,
    shortSide,
    pixelRatio: Math.max(1, Math.min(3, window.devicePixelRatio || 1)),
    canFullscreen: typeof document?.documentElement?.requestFullscreen === 'function',
    canLockOrientation: typeof so?.lock === 'function',
    updatedAt: Date.now(),
  };
}

function profileKey(p: DeviceProfile): string {
  return [
    p.kind,
    p.orientation,
    p.os,
    p.touch ? 'touch' : 'pointer',
    p.standalone ? 'pwa' : 'web',
    p.width,
    p.height,
    p.pixelRatio,
    p.canFullscreen ? 'fs' : 'nofs',
    p.canLockOrientation ? 'lock' : 'nolock',
  ].join('|');
}

let profile: DeviceProfile = typeof window !== 'undefined' ? readProfile() : FALLBACK;
let lastKey = profileKey(profile);
const listeners = new Set<() => void>();
let started = false;

function publishAttributes(p: DeviceProfile) {
  if (typeof document === 'undefined') return;
  const el = document.documentElement;
  el.dataset.bwDevice = p.kind;
  el.dataset.bwOrientation = p.orientation;
  el.dataset.bwOs = p.os;
  el.dataset.bwTouch = p.touch ? 'true' : 'false';
  el.dataset.bwStandalone = p.standalone ? 'true' : 'false';
}

function refresh() {
  const next = readProfile();
  const nextKey = profileKey(next);
  if (nextKey === lastKey) return;
  profile = next;
  lastKey = nextKey;
  publishAttributes(profile);
  listeners.forEach((listener) => {
    try { listener(); } catch {}
  });
}

/** Liga os listeners uma única vez (idempotente). */
export function startDeviceProfileWatcher() {
  if (started || typeof window === 'undefined') return;
  started = true;
  publishAttributes(profile);

  const onChange = () => refresh();
  window.addEventListener('resize', onChange, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(onChange, 220));
  document.addEventListener('fullscreenchange', onChange);
  window.matchMedia?.('(orientation: portrait)').addEventListener?.('change', onChange);
  window.matchMedia?.('(pointer: coarse)').addEventListener?.('change', onChange);
  const so: any = (screen as any)?.orientation;
  so?.addEventListener?.('change', onChange);
}

export function useDeviceProfile(): DeviceProfile {
  useEffect(() => {
    startDeviceProfileWatcher();
  }, []);

  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => profile,
    () => profile
  );
}

/**
 * Pede ecrã inteiro + orientação horizontal.
 * Tem de ser chamado a partir de um gesto do utilizador (clique/toque).
 */
export async function requestLandscapeMode(): Promise<{
  ok: boolean;
  fullscreen: boolean;
  locked: boolean;
  message?: string;
}> {
  if (typeof window === 'undefined') return { ok: false, fullscreen: false, locked: false };

  const el: any = document.documentElement;
  let fullscreen = !!document.fullscreenElement;

  if (!fullscreen && typeof el.requestFullscreen === 'function') {
    try {
      await el.requestFullscreen({ navigationUI: 'hide' });
      fullscreen = true;
    } catch {
      // Alguns browsers (iOS) não permitem fullscreen no documento.
    }
  }

  // Dá tempo ao browser para aplicar o fullscreen antes de bloquear.
  await new Promise((resolve) => setTimeout(resolve, 180));

  let locked = false;
  const so: any = (screen as any)?.orientation;
  if (typeof so?.lock === 'function') {
    try {
      await so.lock('landscape');
      locked = true;
    } catch {
      // Orientação bloqueada pelo sistema/navegador.
    }
  }

  const nowLandscape = window.innerWidth > window.innerHeight;
  const ok = locked || nowLandscape;
  let message: string | undefined;
  if (!ok) {
    message = 'Não foi possível mudar automaticamente. Roda o telemóvel e toca em “Continuar na horizontal”.';
  } else if (!locked && fullscreen) {
    message = 'Ecrã inteiro ativo. Se o telemóvel voltar a rodar, mantém a horizontal.';
  }

  return { ok, fullscreen, locked, message };
}

export async function exitFullscreenMode(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {}
  try {
    (screen as any)?.orientation?.unlock?.();
  } catch {}
}

export function isFullscreen(): boolean {
  return typeof document !== 'undefined' && !!document.fullscreenElement;
}
