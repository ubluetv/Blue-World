/**
 * OrientationGate — deteta automaticamente telemóvel + orientação e ajuda o
 * jogador a colocar o Blue World em ecrã horizontal.
 *
 * Os navegadores não permitem rodar/bloquear a orientação sem um gesto do
 * utilizador. Por isso mostramos um ecrã claro com um botão que:
 *   1. pede ecrã inteiro;
 *   2. tenta bloquear a orientação em landscape;
 *   3. se o sistema não permitir, pede para rodar o telemóvel.
 *
 * Em retrato o jogo continua jogável (o HUD adapta-se); o aviso pode ser
 * dispensado e reaberto pelo menu ou pelo botão "📱 Ecrã".
 */
import { useEffect, useRef, useState } from 'react';
import { useDeviceProfile, requestLandscapeMode, isFullscreen } from './deviceProfile';

const PORTRAIT_KEY = 'bw-orientation-portrait-ok';

const DEVICE_LABEL: Record<string, string> = {
  phone: 'Telemóvel',
  tablet: 'Tablet',
  desktop: 'Computador',
};

const OS_LABEL: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  windows: 'Windows',
  mac: 'macOS',
  linux: 'Linux',
  other: 'Sistema desconhecido',
};

function readPortraitOk(): boolean {
  try {
    return localStorage.getItem(PORTRAIT_KEY) === '1';
  } catch {
    return false;
  }
}

export function OrientationGate() {
  const device = useDeviceProfile();
  const [portraitOk, setPortraitOk] = useState(readPortraitOk);
  const [manualOpen, setManualOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const autoTried = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const onOpen = () => {
      setManualOpen(true);
      setMessage(null);
    };
    window.addEventListener('bw:orientation-gate', onOpen);
    return () => window.removeEventListener('bw:orientation-gate', onOpen);
  }, []);

  const phonePortrait = device.kind === 'phone' && device.orientation === 'portrait';
  const show = phonePortrait && (manualOpen || !portraitOk);

  const activateLandscape = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    autoTried.current = true;
    setBusy(true);
    setMessage(null);
    const result = await requestLandscapeMode();
    busyRef.current = false;
    setBusy(false);

    if (result.ok) {
      try {
        localStorage.setItem(PORTRAIT_KEY, '1');
      } catch {}
      setPortraitOk(true);
      setManualOpen(false);
      setMessage(null);
      return;
    }

    setMessage(
      result.message ||
        'O sistema não deixou bloquear a rotação. Roda o telemóvel para a horizontal — o jogo adapta-se automaticamente.'
    );
  };

  // Se o telemóvel já está na horizontal, o aviso deixa de fazer sentido.
  useEffect(() => {
    if (!phonePortrait) {
      setManualOpen(false);
      setMessage(null);
    }
  }, [phonePortrait]);

  // PWA instalada: tenta logo entrar em horizontal. No browser normal o
  // primeiro toque no ecrã faz a tentativa (os browsers exigem um gesto).
  useEffect(() => {
    if (!phonePortrait || portraitOk || !device.standalone) return;
    const timer = window.setTimeout(() => {
      if (!autoTried.current) void activateLandscape();
    }, 450);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phonePortrait, portraitOk, device.standalone]);

  if (!show) {
    // Aviso pequeno para quem escolheu continuar em retrato.
    if (phonePortrait && portraitOk) {
      return (
        <button
          onClick={() => {
            setManualOpen(true);
            setMessage(null);
          }}
          className="fixed bottom-[9.6rem] left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full bg-slate-950/90 backdrop-blur-md border border-cyan-500/50 text-cyan-300 text-[10px] font-bold shadow-xl active:scale-95 transition"
          title="Ativar ecrã horizontal"
        >
          📱 Ecrã horizontal
        </button>
      );
    }
    return null;
  }

  const continuePortrait = () => {
    try {
      localStorage.setItem(PORTRAIT_KEY, '1');
    } catch {}
    setPortraitOk(true);
    setManualOpen(false);
    setMessage(null);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/97 backdrop-blur-lg px-5 py-6 overflow-y-auto"
      onPointerDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('[data-bw-continue]') || target.closest('[data-bw-manual-close]')) return;
        if (autoTried.current) return;
        autoTried.current = true;
        void activateLandscape();
      }}
    >
      <div className="w-full max-w-sm text-center">
        {/* Logótipo */}
        <div className="mb-5 flex items-center justify-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-700 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-cyan-500/30">
            B
          </span>
          <span className="text-xl font-black tracking-tight text-white">
            Blue <span className="text-cyan-400">World</span>
          </span>
        </div>

        {/* Telemóvel animado */}
        <div className="relative mx-auto mb-6 w-28 h-28 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-cyan-500/10 blur-2xl" />
          <div className="bw-rotate-phone relative w-[62px] h-[104px] rounded-[14px] border-2 border-cyan-300/90 bg-slate-900 shadow-[0_0_30px_rgba(34,211,238,0.35)]">
            <div className="absolute left-1/2 top-2 -translate-x-1/2 w-5 h-1 rounded-full bg-cyan-300/70" />
            <div className="absolute inset-x-2 top-5 bottom-3 rounded-md bg-gradient-to-br from-cyan-500/30 via-blue-600/20 to-violet-600/30 border border-cyan-400/30" />
            <div className="absolute left-1/2 bottom-1.5 -translate-x-1/2 w-4 h-4 rounded-full border border-cyan-300/50" />
          </div>
          <span className="absolute -right-1 bottom-1 text-2xl">↻</span>
        </div>

        <h1 className="text-2xl font-black text-white leading-tight">
          Roda o telemóvel
        </h1>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          O Blue World foi desenhado para <strong className="text-cyan-300">ecrã horizontal</strong>.
          Assim vês mais cidade, os botões ficam ao alcance dos dedos e a câmara mostra o teu cidadão.
        </p>

        <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono text-slate-400">
          <span className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700">
            {DEVICE_LABEL[device.kind] || device.kind} detetado
          </span>
          <span className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700">
            {OS_LABEL[device.os] || device.os}
          </span>
          <span className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700">
            {device.width}×{device.height}
          </span>
          {device.touch && (
            <span className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700">
              toque
            </span>
          )}
        </div>

        {message && (
          <div className="mt-4 px-3 py-2 rounded-xl bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[11px] leading-snug">
            {message}
          </div>
        )}

        <button
          onClick={activateLandscape}
          disabled={busy}
          className="mt-6 w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-black text-base shadow-xl shadow-cyan-500/25 active:scale-[0.98] transition disabled:opacity-60"
        >
          {busy ? 'A ativar…' : '📱 Ativar ecrã horizontal'}
        </button>

        <button
          onClick={continuePortrait}
          data-bw-continue="true"
          className="mt-2.5 w-full py-3 rounded-2xl bg-slate-900/80 border border-slate-700 text-slate-300 font-bold text-sm hover:border-slate-500 active:scale-[0.98] transition"
        >
          Continuar em retrato
        </button>

        <p className="mt-4 text-[10px] text-slate-500 leading-relaxed">
          {isFullscreen()
            ? 'Ecrã inteiro ativo. Se rodares o telemóvel, o jogo acompanha.'
            : 'Toca em qualquer lado para tentar ativar o ecrã horizontal. O navegador só permite mudar a orientação depois de um toque. Podes voltar a este ecrã no menu ☰ → Ecrã.'}
        </p>
      </div>
    </div>
  );
}
