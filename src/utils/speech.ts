/**
 * speech — ditado e leitura em voz alta (pt-PT) para as conversas.
 *
 * Usa a Web Speech API quando existe (Chrome/Edge/Android). Se o navegador
 * não suportar, a conversa continua por texto sem bloquear o jogo.
 */

export type SpeechToText = {
  supported: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SttOptions = {
  lang?: string;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
};

export function createSpeechToText(options: SttOptions): SpeechToText | null {
  if (typeof window === 'undefined') return null;
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = options.lang || 'pt-PT';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event: any) => {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) final += text;
      else interim += text;
    }
    if (interim) options.onInterim?.(interim);
    if (final) options.onFinal?.(final.trim());
  };

  recognition.onerror = (event: any) => {
    const code = event?.error || 'erro';
    const message =
      code === 'not-allowed'
        ? 'O microfone foi bloqueado pelo navegador.'
        : code === 'no-speech'
          ? 'Não ouvi nada. Tenta falar mais perto do microfone.'
          : code === 'network'
            ? 'O ditado precisa de internet neste navegador.'
            : `Ditado indisponível (${code}).`;
    options.onError?.(message);
  };

  recognition.onend = () => options.onEnd?.();

  return {
    supported: true,
    start: () => {
      try {
        recognition.start();
      } catch {
        // Já estava a ouvir — ignora.
      }
    },
    stop: () => {
      try { recognition.stop(); } catch {}
    },
    abort: () => {
      try { recognition.abort(); } catch {}
    },
  };
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function preferredVoice(lang: string): SpeechSynthesisVoice | null {
  try {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('pt')) ||
      null
    );
  } catch {
    return null;
  }
}

export function speakText(text: string, lang = 'pt-PT'): boolean {
  if (!canSpeak() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 1.02;
    u.pitch = 1;
    u.volume = 0.95;
    const voice = preferredVoice(lang);
    if (voice) u.voice = voice;
    window.speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  try { window.speechSynthesis.cancel(); } catch {}
}
