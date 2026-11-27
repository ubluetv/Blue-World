/**
 * graphicsQuality — configuração central de qualidade gráfica do Blue World.
 *
 * Permite ao jogador escolher entre 4 níveis (Baixo / Médio / Alto / Ultra)
 * e deteta automaticamente o melhor nível para o dispositivo na primeira
 * visita. O valor é persistido em localStorage e lido pelo motor 3D sem
 * re-renders (o PostFX reage ao estado reativo).
 */
export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';

export const QUALITY_PRESETS: Record<
  QualityLevel,
  {
    label: string;
    description: string;
    dpr: [number, number];
    bloom: boolean;
    ao: boolean;
    aoQuality: 'performance' | 'low' | 'medium' | 'high';
    godRays: boolean;
    depthOfField: boolean;
    chromatic: boolean;
    noise: boolean;
    shadows: boolean;
  }
> = {
  low: {
    label: 'Baixo',
    description: 'Máximo desempenho — telemóveis e PCs modestos.',
    dpr: [0.6, 1],
    bloom: false,
    ao: false,
    aoQuality: 'performance',
    godRays: false,
    depthOfField: false,
    chromatic: false,
    noise: false,
    shadows: false,
  },
  medium: {
    label: 'Médio',
    description: 'Equilíbrio entre beleza e fluidez.',
    dpr: [0.8, 1.25],
    bloom: true,
    ao: false,
    aoQuality: 'low',
    godRays: false,
    depthOfField: false,
    chromatic: false,
    noise: false,
    shadows: true,
  },
  high: {
    label: 'Alto',
    description: 'Luz atmosférica, sombras suaves e oclusão ambiente.',
    dpr: [1, 1.5],
    bloom: true,
    ao: true,
    aoQuality: 'medium',
    godRays: true,
    depthOfField: false,
    chromatic: true,
    noise: true,
    shadows: true,
  },
  ultra: {
    label: 'Ultra',
    description: 'Todos os efeitos, oclusão de alta qualidade e profundidade.',
    dpr: [1, 2],
    bloom: true,
    ao: true,
    aoQuality: 'high',
    godRays: true,
    depthOfField: true,
    chromatic: true,
    noise: true,
    shadows: true,
  },
};

const KEY = 'bw-graphics-quality';

/** Deteta automaticamente um nível sensato para o dispositivo. */
export function autoQuality(): QualityLevel {
  if (typeof navigator === 'undefined') return 'medium';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as any).deviceMemory || 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (mobile || cores <= 4 || mem <= 4) return 'low';
  if (cores >= 8 && mem >= 8 && dpr >= 1.5) return 'ultra';
  if (cores >= 6 && mem >= 6) return 'high';
  return 'medium';
}

export function loadQuality(): QualityLevel {
  try {
    const raw = localStorage.getItem(KEY) as QualityLevel | null;
    if (raw && raw in QUALITY_PRESETS) return raw;
  } catch {}
  return autoQuality();
}

export function saveQuality(level: QualityLevel) {
  try {
    localStorage.setItem(KEY, level);
  } catch {}
  window.dispatchEvent(new CustomEvent('bw:graphics-quality', { detail: level }));
}
