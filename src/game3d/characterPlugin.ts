/**
 * CharacterPlugin — "Blue Character Forge"
 * Plugin oficial de criação de personagens do Blue World.
 * TODOS os personagens do jogo (jogador, NPCs, jogadores remotos) são gerados
 * por este plugin, com aparência determinística a partir de um seed.
 */
export type HairStyle = 'curto' | 'longo' | 'rabo' | 'calvo' | 'moicano' | 'afro';

export type CharacterStyle = {
  name?: string;
  seed: string;
  /** seed separado para o rosto — permite "gerar novo rosto" sem mudar a identidade */
  faceSeed?: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  top: string;
  bottom: string;
  shoes: string;
  accessory: 'none' | 'oculos' | 'bone' | 'mochila' | 'brincos';
  height: number; // 0.92 – 1.08
  build: number;  // 0.9 – 1.12
};

export const SKINS = ['#f5d0a9', '#e0ac69', '#c68642', '#8d5524', '#6b4423', '#f1c8a5', '#a86b3c'];
export const HAIRS = ['#0f172a', '#3f2305', '#6b3f1d', '#a16207', '#d4a24c', '#7c2d12', '#e5e7eb'];
export const TOPS = ['#0ea5e9', '#ef4444', '#22c55e', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#f8fafc'];
export const BOTTOMS = ['#1e293b', '#334155', '#1d4ed8', '#78350f', '#3f6212', '#4c1d95'];
export const SHOES = ['#0f172a', '#f8fafc', '#7c2d12', '#be123c', '#1e40af'];
export const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'curto', label: 'Curto' },
  { id: 'longo', label: 'Longo' },
  { id: 'rabo', label: 'Rabo de cavalo' },
  { id: 'afro', label: 'Afro' },
  { id: 'moicano', label: 'Moicano' },
  { id: 'calvo', label: 'Calvo' },
];

const KEY = 'bw-character';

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

const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length) % arr.length];

const listeners = new Set<() => void>();

/** Cache estável para useSyncExternalStore (load() devolve sempre a mesma referência). */
let cachedStyle: CharacterStyle | null = null;

export const characterPlugin = {
  id: 'blue-character-forge',
  name: 'Blue Character Forge',
  description: 'Plugin oficial de criação de personagens — gera todos os habitantes do Blue World.',
  version: '1.0.0',

  /** Personagem padrão do criador */
  defaults(): CharacterStyle {
    return {
      seed: 'blue-world-founder',
      faceSeed: 'blue-world-founder',
      name: 'Genesis Wine',
      skin: '#e0ac69',
      hair: '#3f2305',
      hairStyle: 'curto',
      top: '#0ea5e9',
      bottom: '#334155',
      shoes: '#0f172a',
      accessory: 'none',
      height: 1,
      build: 1,
    };
  },

  /** Gera um personagem determinístico (mesmo seed = mesma pessoa) */
  generate(seed: string, name?: string): CharacterStyle {
    const key = seed || 'anon';
    const r = rng(hashSeed(key));
    return {
      seed: key,
      faceSeed: `${key}:face`,
      name,
      skin: pick(r, SKINS),
      hair: pick(r, HAIRS),
      hairStyle: pick(r, ['curto', 'longo', 'rabo', 'afro', 'curto', 'moicano'] as HairStyle[]),
      top: pick(r, TOPS),
      bottom: pick(r, BOTTOMS),
      shoes: pick(r, SHOES),
      accessory: pick(r, ['none', 'none', 'oculos', 'bone', 'mochila', 'brincos'] as CharacterStyle['accessory'][]),
      height: 0.94 + Math.round(r() * 12) / 100,
      build: 0.92 + Math.round(r() * 16) / 100,
    };
  },

  load(): CharacterStyle | null {
    if (cachedStyle) return cachedStyle;
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      cachedStyle = { ...this.defaults(), ...parsed };
      return cachedStyle;
    } catch {
      return null;
    }
  },

  /** Snapshot estável para useSyncExternalStore. */
  getSnapshot(): CharacterStyle | null {
    return this.load();
  },

  save(style: CharacterStyle) {
    cachedStyle = style;
    try { localStorage.setItem(KEY, JSON.stringify(style)); } catch {}
    listeners.forEach((l) => l());
  },

  reset(seed: string, name?: string): CharacterStyle {
    const c = this.generate(seed, name);
    this.save(c);
    return c;
  },

  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
  },

  options() {
    return {
      skins: SKINS,
      hairs: HAIRS,
      tops: TOPS,
      bottoms: BOTTOMS,
      shoes: SHOES,
      hairStyles: HAIR_STYLES,
      accessories: [
        { id: 'none', label: 'Nenhum' },
        { id: 'oculos', label: 'Óculos' },
        { id: 'bone', label: 'Boné' },
        { id: 'mochila', label: 'Mochila' },
        { id: 'brincos', label: 'Brincos' },
      ] as Array<{ id: CharacterStyle['accessory']; label: string }>,
    };
  },
};
