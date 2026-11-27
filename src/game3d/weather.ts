/**
 * weather — clima determinístico e lento do Blue World.
 *
 * O clima muda a cada 8 horas de jogo (e não a cada hora). Cada cidade tem
 * o seu próprio padrão, mas todos os clientes calculam exatamente o mesmo
 * resultado a partir de (cidade, dia, hora).
 */

export type WeatherKind = 'limpo' | 'chuva' | 'neve' | 'nevoeiro';

/** Quantas horas de jogo cada estado de clima dura. */
export const WEATHER_PERIOD_HOURS = 8;

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  limpo: 'Céu limpo',
  chuva: 'Chuva',
  neve: 'Neve',
  nevoeiro: 'Nevoeiro',
};

export const WEATHER_ICON: Record<WeatherKind, string> = {
  limpo: '☀️',
  chuva: '🌧️',
  neve: '❄️',
  nevoeiro: '🌫️',
};

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Índice do "bloco" de clima atual. */
export function weatherEpoch(day: number, hour: number): number {
  return Math.floor((Math.max(0, day) * 24 + hour) / WEATHER_PERIOD_HOURS);
}

export function getWeather(cityId: string, day: number, hour: number): WeatherKind {
  const epoch = weatherEpoch(day, hour);
  const random = rng(hashSeed(`${cityId || 'blue-city'}:${epoch}`));
  const roll = random();
  const isCold = hour < 7 || hour >= 20;

  // Distribuição calma: a maior parte do tempo é céu limpo.
  if (roll < 0.1) return 'chuva';
  if (roll < 0.16) return 'nevoeiro';
  if (roll < 0.21 && isCold) return 'neve';
  return 'limpo';
}

/**
 * Temperatura ambiente (°C), calculada de forma suave.
 * Muda devagar ao longo do dia e leva alguns minutos a acompanhar o clima.
 */
export function getTemperature(hour: number, weather: WeatherKind): number {
  const h = ((hour % 24) + 24) % 24;
  // Mínimo ~05:00, máximo ~15:00.
  const daily = 20 + 7 * Math.sin(((h - 9) / 24) * Math.PI * 2);
  const weatherOffset =
    weather === 'chuva' ? -4.5 : weather === 'neve' ? -12 : weather === 'nevoeiro' ? -2.5 : 0;
  return Math.round((daily + weatherOffset) * 10) / 10;
}

/** Névoa alvo para cada clima, misturada com a noite. */
export function getFogTarget(weather: WeatherKind, nightFactor: number) {
  const night = Math.max(0, Math.min(1, nightFactor));
  const dayColor = '#8fc4e8';
  const nightColor = '#0b1533';

  const blend = (day: string, nightHex: string) => {
    const parse = (hex: string) => {
      const h = hex.replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    };
    const [ar, ag, ab] = parse(day);
    const [br, bg, bb] = parse(nightHex);
    const to = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return `#${to(ar + (br - ar) * night)}${to(ag + (bg - ag) * night)}${to(ab + (bb - ab) * night)}`;
  };

  switch (weather) {
    case 'nevoeiro':
      return { color: blend('#c7d2dc', '#26324d'), near: 10, far: 130 };
    case 'chuva':
      return { color: blend('#7f9bb3', '#101b33'), near: 55, far: 290 };
    case 'neve':
      return { color: blend('#dbeafe', '#1e293b'), near: 40, far: 240 };
    default:
      return { color: blend(dayColor, nightColor), near: 90, far: 380 };
  }
}
