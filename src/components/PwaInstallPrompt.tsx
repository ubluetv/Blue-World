/**
 * PwaInstallPrompt — instalação do Blue World como app no telemóvel.
 * Android/Chrome usa o evento beforeinstallprompt; iPhone mostra as
 * instruções de "Adicionar ao Ecrã Principal".
 */
import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISS_KEY = 'bw-pwa-install-dismissed';

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true
  );
}

function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [installed, setInstalled] = useState(() => isStandalone());

  useEffect(() => {
    if (installed) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      let dismissed = 0;
      try {
        dismissed = Number(localStorage.getItem(DISMISS_KEY) || 0);
      } catch {}
      if (Date.now() - dismissed > 7 * 24 * 60 * 60 * 1000) {
        timer = setTimeout(() => setVisible(true), 9000);
      }
    };

    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
    };

    const onOpen = () => {
      setVisible(true);
      setIosHint(!deferred && isIOS());
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('bw:install-pwa', onOpen);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('bw:install-pwa', onOpen);
    };
  }, [installed, deferred]);

  if (installed || !visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const install = async () => {
    if (!deferred) {
      setIosHint(isIOS());
      return;
    }
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === 'accepted') {
      setInstalled(true);
      setVisible(false);
    } else {
      dismiss();
    }
  };

  return (
    <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] w-[min(380px,calc(100vw-1rem))] pointer-events-auto">
      <div className="rounded-2xl bg-slate-950/95 backdrop-blur-md border border-cyan-500/50 shadow-2xl p-3 flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center text-white shrink-0">
          <Smartphone size={19} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-black text-slate-100">Blue World no telemóvel</div>
          <div className="text-[10px] text-slate-400 leading-relaxed mt-0.5">
            {iosHint || !deferred
              ? 'No iPhone/iPad: toca em Partilhar → Adicionar ao Ecrã Principal.'
              : 'Instala a app para jogar em ecrã inteiro, com ícone próprio e arranque rápido.'}
          </div>
          <div className="flex items-center gap-1.5 mt-2">
            {deferred && (
              <button
                onClick={() => void install()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[10px] font-black transition"
              >
                <Download size={12} /> Instalar
              </button>
            )}
            <button
              onClick={dismiss}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition"
            >
              Agora não
            </button>
          </div>
        </div>
        <button
          onClick={dismiss}
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center shrink-0"
          title="Fechar"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}
