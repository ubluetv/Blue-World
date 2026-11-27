/**
 * cityTheme — identidade visual de cada cidade do Blue World.
 * Muda o chão, a praça, as árvores, os edifícios e os adereços únicos,
 * para que viajar entre cidades seja realmente diferente.
 */
export type CityProp = 'none' | 'beach' | 'industrial' | 'capital' | 'neon' | 'harbor';

export type CityTheme = {
  ground: string;
  plaza: string;
  road: string;
  sidewalk: string;
  accent: string;
  tree: 'pine' | 'palm';
  prop: CityProp;
  towerTint: string;
  heightMul: number;
  fog: string;
  water: boolean;
};

const THEMES: Record<string, CityTheme> = {
  'blue-city': {
    ground: '#197a63', plaza: '#64748b', road: '#334155', sidewalk: '#a3aebd',
    accent: '#22d3ee', tree: 'pine', prop: 'none', towerTint: '#60a5fa',
    heightMul: 1, fog: '#0b2a3a', water: true,
  },
  'blue-beach': {
    ground: '#e8d5a3', plaza: '#d6c39a', road: '#3f4652', sidewalk: '#cdbfa3',
    accent: '#f59e0b', tree: 'palm', prop: 'beach', towerTint: '#fdba74',
    heightMul: 0.75, fog: '#143b52', water: true,
  },
  'blue-industrial': {
    ground: '#4b5563', plaza: '#57534e', road: '#1f2937', sidewalk: '#78716c',
    accent: '#f97316', tree: 'pine', prop: 'industrial', towerTint: '#a8a29e',
    heightMul: 0.85, fog: '#1c1917', water: true,
  },
  'blue-island': {
    ground: '#d9c48d', plaza: '#c9b98f', road: '#3f4652', sidewalk: '#cdbfa3',
    accent: '#14b8a6', tree: 'palm', prop: 'harbor', towerTint: '#5eead4',
    heightMul: 0.8, fog: '#0f3b3a', water: true,
  },
  'blue-capital': {
    ground: '#3f6212', plaza: '#e2e8f0', road: '#334155', sidewalk: '#cbd5e1',
    accent: '#a78bfa', tree: 'pine', prop: 'capital', towerTint: '#c4b5fd',
    heightMul: 1.35, fog: '#1e1b4b', water: true,
  },
  'blue-metropolis': {
    ground: '#111827', plaza: '#1e293b', road: '#0b1220', sidewalk: '#334155',
    accent: '#e879f9', tree: 'pine', prop: 'neon', towerTint: '#f0abfc',
    heightMul: 1.7, fog: '#2e1065', water: true,
  },
};

export function cityTheme(cityId?: string): CityTheme {
  return THEMES[cityId || 'blue-city'] || THEMES['blue-city'];
}
