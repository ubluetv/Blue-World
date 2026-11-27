/**
 * dayCycle — ciclo dia/noite contínuo e partilhado por TODO o mundo.
 *
 * O jogo usa horas inteiras (inGameHour), mas a transição visual é feita
 * com um fator contínuo `nightFactor` (0 = dia, 1 = noite). Assim o céu,
 * as luzes, a névoa, as janelas e a música mudam em conjunto, sem saltos.
 *
 * Horário:
 *  • 05:00–07:00  amanhecer
 *  • 07:00–17:30  dia
 *  • 17:30–20:30  pôr do sol (a noite chega devagar)
 *  • 20:30–05:00  noite
 */

export type DayPhase = 'noite' | 'amanhecer' | 'dia' | 'entardecer';

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export type DayCycle = {
  hour: number;
  /** 0 = pleno dia, 1 = noite fechada */
  nightFactor: number;
  isNight: boolean;
  phase: DayPhase;
  /** ângulo do sol no céu (radianos) */
  sunAngle: number;
  /** -1 (abaixo do horizonte) .. 1 (zénite) */
  sunElevation: number;
  /** cor do céu interpolada para uso em HUD/telefone */
  skyTop: string;
  skyBottom: string;
};

const DAY_TOP = '#2d8fd4';
const DAY_BOTTOM = '#cfe9ff';
const NIGHT_TOP = '#050b1e';
const NIGHT_BOTTOM = '#16203f';
const DUSK_TOP = '#2b5f9e';
const DUSK_BOTTOM = '#ffb46b';

function mixHex(a: string, b: string, t: number) {
  const parse = (hex: string) => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const to = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${to(ar + (br - ar) * t)}${to(ag + (bg - ag) * t)}${to(ab + (bb - ab) * t)}`;
}

export function getDayCycle(hourInput: number): DayCycle {
  const hour = ((hourInput % 24) + 24) % 24;

  // Pôr do sol: começa às 17:30 e fica completamente escuro às 20:30.
  const dusk = smoothstep(17.5, 20.5, hour);
  // Amanhecer: ainda noite às 04:30, dia claro às 07:00.
  const dawn = 1 - smoothstep(4.5, 7.0, hour);
  const nightFactor = Math.max(dusk, dawn);

  const sunAngle = (hour / 24) * Math.PI * 2 - Math.PI / 2;
  const sunElevation = Math.sin(sunAngle);

  let phase: DayPhase = 'dia';
  if (nightFactor > 0.82) phase = 'noite';
  else if (hour >= 4.5 && hour < 7) phase = 'amanhecer';
  else if (hour >= 17.5 && hour < 20.5) phase = 'entardecer';

  // Céu: dia → entardecer → noite (e vice-versa no amanhecer).
  const golden = hour >= 16.5 && hour < 20.5 ? smoothstep(16.5, 19.0, hour) : 0;
  const nightTop = nightFactor > 0 ? nightFactor : 0;
  const topDay = golden > 0 ? mixHex(DAY_TOP, DUSK_TOP, golden) : DAY_TOP;
  const bottomDay = golden > 0 ? mixHex(DAY_BOTTOM, DUSK_BOTTOM, golden) : DAY_BOTTOM;
  const skyTop = mixHex(topDay, NIGHT_TOP, nightTop);
  const skyBottom = mixHex(bottomDay, NIGHT_BOTTOM, nightTop);

  return {
    hour,
    nightFactor,
    isNight: nightFactor >= 0.55,
    phase,
    sunAngle,
    sunElevation,
    skyTop,
    skyBottom,
  };
}

/** Rótulo curto para HUD/telefone. */
export function phaseLabel(phase: DayPhase): string {
  switch (phase) {
    case 'noite':
      return 'Noite';
    case 'amanhecer':
      return 'Amanhecer';
    case 'entardecer':
      return 'Entardecer';
    default:
      return 'Dia';
  }
}
