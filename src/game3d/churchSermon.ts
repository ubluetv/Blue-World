/**
 * churchSermon — motor do sermão automático da Igreja da Luz Divina.
 *
 * Usa a voz do sistema (Speech Synthesis, pt-PT) para pregar enquanto o
 * jogador está dentro da igreja. Se o áudio não estiver disponível (ou o
 * browser bloquear a voz), o sermão continua em legendas ao vivo.
 *
 * O estado é um singleton fora do React para que o PreacherAgent (3D) e a
 * interface possam reagir sem re-renderizar a cena inteira.
 */

export type SermonSegment = {
  title: string;
  verse: string;
  text: string;
};

export type SermonSnapshot = {
  active: boolean;
  playing: boolean;
  muted: boolean;
  volume: number;
  index: number;
  total: number;
  title: string;
  verse: string;
  subtitle: string;
  speaking: boolean;
  supported: boolean;
};

export const SERMONS: SermonSegment[] = [
  {
    title: 'A paz esteja convosco',
    verse: '«Vinde a mim todos os que estais cansados.» — Mateus 11:28',
    text: 'Bem-vindo à Igreja da Luz Divina. Aqui há lugar para todos: para quem tem fé, para quem duvida e para quem procura esperança. Respira fundo. Deixa o peso do dia lá fora e recebe a paz que renova o coração.',
  },
  {
    title: 'Fé para o caminho',
    verse: '«A fé é a certeza daquilo que esperamos.» — Hebreus 11:1',
    text: 'A fé não é saber todas as respostas. É dar o próximo passo mesmo quando o caminho parece escuro. Cada manhã é uma nova oportunidade de confiar, de recomeçar e de acreditar que o bem ainda é possível.',
  },
  {
    title: 'O amor ao próximo',
    verse: '«Amai-vos uns aos outros como eu vos amei.» — João 13:34',
    text: 'O amor não é apenas um sentimento: é uma escolha prática. Está em ouvir sem julgar, em partilhar o pão, em defender quem não tem voz. O mundo muda quando cada um de nós decide tratar o outro com dignidade.',
  },
  {
    title: 'Perdão e recomeço',
    verse: '«Perdoa-nos as nossas ofensas.» — Mateus 6:12',
    text: 'Todos erramos. O perdão não apaga o passado, mas liberta o futuro. Perdoar é deixar de carregar uma pedra que não nos pertence. Se hoje precisas de recomeçar, saiba que a misericórdia é maior do que a tua queda.',
  },
  {
    title: 'Esperança nos dias difíceis',
    verse: '«O Senhor é a minha luz e a minha salvação.» — Salmo 27:1',
    text: 'Há dias em que o céu parece fechado. Mesmo assim, a luz não deixa de existir. A esperança é uma semente que cresce no silêncio. Não desistas: há pessoas que precisam do teu testemunho e do teu cuidado.',
  },
  {
    title: 'Gratidão',
    verse: '«Em tudo dai graças.» — 1 Tessalonicenses 5:18',
    text: 'A gratidão muda o olhar. Em vez de contarmos apenas o que nos falta, podemos reconhecer o que já recebemos: a vida, o trabalho, os amigos, a família e a possibilidade de servir. Agradece hoje por algo simples.',
  },
  {
    title: 'A força da comunidade',
    verse: '«Onde dois ou três estiverem reunidos em meu nome.» — Mateus 18:20',
    text: 'Ninguém foi feito para viver sozinho. A comunidade é o lugar onde partilhamos alegrias e dores, onde crescemos e onde aprendemos a pedir ajuda. Cuida da tua comunidade e deixa que ela cuide de ti.',
  },
  {
    title: 'Ide em paz',
    verse: '«A paz vos deixo, a minha paz vos dou.» — João 14:27',
    text: 'Ao sair desta igreja, leva contigo a paz que recebeste. Sê luz onde estiveres: em casa, no trabalho, na rua e no teu telemóvel. Que as tuas palavras construam pontes e que as tuas mãos façam o bem. Vai em paz.',
  },
];

const listeners = new Set<() => void>();
const supported =
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof (window as any).SpeechSynthesisUtterance !== 'undefined';

let active = false;
let playing = false;
let muted = false;
let volume = 0.9;
let index = 0;
let speaking = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let utterance: SpeechSynthesisUtterance | null = null;

function snapshot(): SermonSnapshot {
  const segment = SERMONS[index] || SERMONS[0];
  return {
    active,
    playing,
    muted,
    volume,
    index,
    total: SERMONS.length,
    title: active ? segment.title : '',
    verse: active ? segment.verse : '',
    subtitle: active ? segment.text : '',
    speaking,
    supported,
  };
}

let cached = snapshot();

function publish() {
  cached = snapshot();
  listeners.forEach((cb) => cb());
}

function clearTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

function cancelSpeech() {
  speaking = false;
  utterance = null;
  if (!supported) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // alguns browsers lançam se a voz ainda não estiver pronta
  }
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (!supported) return null;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const pt = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
    return (
      pt.find((v) => v.lang.toLowerCase() === 'pt-pt') ||
      pt.find((v) => v.lang.toLowerCase().startsWith('pt-br')) ||
      pt[0] ||
      null
    );
  } catch {
    return null;
  }
}

function scheduleNext(delay: number) {
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    if (!active || !playing) return;
    index = (index + 1) % SERMONS.length;
    playSegment();
  }, delay);
}

function playSegment() {
  if (!active || !playing) return;
  clearTimer();
  cancelSpeech();
  const segment = SERMONS[index] || SERMONS[0];
  publish();

  // Sem voz disponível: o sermão continua em legendas, ao ritmo da leitura.
  if (!supported || muted || volume <= 0.001) {
    const readingTime = Math.max(5000, Math.min(15000, segment.text.length * 62));
    scheduleNext(readingTime);
    return;
  }

  const Utterance = (window as any).SpeechSynthesisUtterance as typeof SpeechSynthesisUtterance;
  const u = new Utterance(segment.text);
  u.lang = 'pt-PT';
  u.rate = 0.92;
  u.pitch = 0.95;
  u.volume = volume;
  const voice = pickVoice();
  if (voice) u.voice = voice;

  u.onstart = () => {
    speaking = true;
    publish();
  };
  u.onend = () => {
    speaking = false;
    publish();
    scheduleNext(1500);
  };
  u.onerror = () => {
    speaking = false;
    publish();
    scheduleNext(1200);
  };

  utterance = u;
  try {
    window.speechSynthesis.speak(u);
  } catch {
    speaking = false;
    publish();
    scheduleNext(1200);
    return;
  }

  // Rede de segurança: se o browser nunca disparar onend, o sermão avança.
  const maxSpeechTime = Math.max(8000, Math.min(30000, segment.text.length * 85 + 5000));
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    if (!active || !playing) return;
    if (utterance === u) {
      speaking = false;
      publish();
      index = (index + 1) % SERMONS.length;
      playSegment();
    }
  }, maxSpeechTime);
}

function start() {
  if (active) {
    if (!playing) resume();
    return;
  }
  active = true;
  playing = true;
  index = 0;
  speaking = false;
  publish();
  playSegment();
}

function stop() {
  active = false;
  playing = false;
  clearTimer();
  cancelSpeech();
  publish();
}

function pause() {
  if (!active) return;
  playing = false;
  clearTimer();
  cancelSpeech();
  publish();
}

function resume() {
  if (!active) {
    start();
    return;
  }
  playing = true;
  publish();
  playSegment();
}

function toggle() {
  if (!active) start();
  else if (playing) pause();
  else resume();
}

function next() {
  if (!active) {
    start();
    return;
  }
  playing = true;
  index = (index + 1) % SERMONS.length;
  publish();
  playSegment();
}

function setMuted(value: boolean) {
  muted = !!value;
  publish();
  if (active && playing) playSegment();
}

function setVolume(value: number) {
  volume = Math.max(0, Math.min(1, value));
  if (utterance) {
    try {
      utterance.volume = volume;
    } catch {
      // ignora browsers que não permitem alterar a voz em curso
    }
  }
  publish();
}

function isSpeaking() {
  return speaking;
}

export const churchSermon = {
  id: 'church-sermon',
  name: 'Sermão da Igreja da Luz Divina',
  segments: SERMONS,
  start,
  stop,
  pause,
  resume,
  toggle,
  next,
  setMuted,
  setVolume,
  isSpeaking,
  getSnapshot: () => cached,
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
};

// Ponte de diagnóstico para testes automatizados.
if (typeof window !== 'undefined') {
  (window as any).__bwChurchSermon = churchSermon;
}
