/**
 * Endereço do servidor Blue World.
 *
 * • PWA/web: vazio → usa a mesma origem (window.location.origin).
 * • APK/Capacitor com assets locais: define VITE_SERVER_URL no build,
 *   por exemplo VITE_SERVER_URL=https://blueworld.example.com
 * • APK em modo "site remoto": podes também definir server.url no
 *   capacitor.config.json (ver MOBILE.md).
 */
const raw = (import.meta as any).env?.VITE_SERVER_URL as string | undefined;

export const SERVER_URL = String(raw || '').replace(/\/+$/, '');

export function apiUrl(path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return SERVER_URL ? `${SERVER_URL}${normalized}` : normalized;
}

export function socketUrl() {
  if (SERVER_URL) return SERVER_URL;
  return typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
}
