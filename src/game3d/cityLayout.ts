/**
 * cityLayout — cálculo compartilhado entre render (CityLayer) e física (PlayerR3F).
 * Assim o prédio visual e a colisão usam EXATAMENTE as mesmas posições/tamanhos.
 */
import type { City, Plot } from '../types/game';

export type BuildingBoxAABB = { minX: number; maxX: number; minZ: number; maxZ: number };

export type BuildingSpec = {
  pos: [number, number, number];
  color: string;
  height: number;
  owned: boolean;
  hasBuilding: boolean;
  name: string;
  type: string;
  price: number;
  /** lote a que o edifício pertence */
  plotId?: string;
  /** variante visual do edifício */
  variant?: string;
  box: { minX: number; maxX: number; minZ: number; maxZ: number };
};

const BUILDING_COLORS: Record<string, string> = {
  restaurant: '#f97316',
  market: '#22c55e',
  factory: '#a3a3a3',
  bank: '#eab308',
  hotel: '#06b6d4',
  residence: '#60a5fa',
  farm: '#84cc16',
  nightclub: '#d946ef',
  hospital: '#f43f5e',
  arena: '#8b5cf6',
  church: '#e2e8f0',
};

const BUILDING_SIZE = 9; // largura/profundidade no chão
const PLOT_SPACING = 42; // densidade da malha urbana

/** Tipos com forma própria (diferença visual entre edifícios) */
export const BUILDING_VARIANTS: Record<string, string[]> = {
  restaurant: ['chalé', 'clássico', 'moderno'],
  market: ['supermercado', ' Mercado coberto', 'boutique'],
  bank: ['colunata', 'torre de vidro', 'clássico'],
  hotel: ['grande hotel', 'torre', 'resort'],
  factory: ['chaminés', 'hangar', ' silo'],
  residence: ['moradia', 'torre', 'sobrado'],
  farm: ['celeiro', 'estufa', 'silo'],
  nightclub: ['neon', 'clássico', 'lounge'],
  hospital: ['clínica', 'torre médica', 'pavilhão'],
  arena: ['domo', 'estádio', 'pavilhão'],
  church: ['catedral', 'capela', 'basílica'],
};

export function computeBuildingSpecs(city: City | undefined): BuildingSpec[] {
  if (!city) return [];
  const specs: BuildingSpec[] = city.plots.map((plot: Plot, i: number) => {
    const gridX = (plot.gridX ?? 1) - 1.5;
    const gridY = (plot.gridY ?? 1) - 1;
    const x = gridX * PLOT_SPACING + ((i % 2 === 0) ? -10 : 10) * 0.6;
    const z = gridY * PLOT_SPACING + ((Math.floor(i / 2) % 2 === 0) ? -12 : 12);
    const type = plot.building?.type || 'residence';
    const color = BUILDING_COLORS[type] || '#64748b';
    const height = Math.min(28, 8 + (plot.price ?? 0) / 900);
    // A igreja tem torre sineira e alpendre: a colisão acompanha a fachada.
    const half = type === 'church' ? 6.4 : BUILDING_SIZE / 2;
    const variants = BUILDING_VARIANTS[type] || ['clássico'];
    return {
      pos: [x, 0, z] as [number, number, number],
      color,
      height,
      owned: plot.owner === 'player',
      hasBuilding: !!plot.building,
      name: plot.building?.name || plot.name || 'Edifício',
      type,
      price: plot.price ?? 0,
      plotId: plot.id,
      variant: variants[i % variants.length],
      box: { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half },
    };
  });
  return specs;
}

/**
 * Edifícios de preenchimento — geram a cidade para lá dos lotes "oficiais".
 * O arquipélago não tem limites: districts enteros crescem além do núcleo.
 */
export type FillerBuilding = {
  pos: [number, number, number];
  color: string;
  height: number;
  type: string;
  variant: string;
  box: { minX: number; maxX: number; minZ: number; maxZ: number };
};

const FILLER_TYPES = ['residence', 'market', 'restaurant', 'bank', 'hotel', 'factory', 'nightclub', 'hospital'];

export function computeFillerBuildings(
  city: City | undefined,
  opts: { radius: number; spacing: number; avoid: { minX: number; maxX: number; minZ: number; maxZ: number } }
): FillerBuilding[] {
  const out: FillerBuilding[] = [];
  const half = BUILDING_SIZE / 2;
  const { radius, spacing } = opts;

  // Semente determinística por cidade — cada cidade tem o seu traçado
  let seed = 1337;
  const idStr = (city?.id || 'blue-city').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  seed = 1337 + idStr * 7919;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let gx = -radius; gx <= radius; gx += spacing) {
    for (let gz = -radius; gz <= radius; gz += spacing) {
      const jitterX = (rnd() - 0.5) * spacing * 0.55;
      const jitterZ = (rnd() - 0.5) * spacing * 0.55;
      const x = gx + jitterX;
      const z = gz + jitterZ;
      const d = Math.hypot(x, z);

      // fora do núcleo (os lotes oficiais ficam lá)
      if (d < 150) continue;
      // não invadir o mato
      if (z > 190 && Math.abs(x) < 60) continue;
      // não construir sobre o aeroporto
      if (Math.hypot(x - 380, z + 260) < 150) continue;
      // densidade decresce com a distância (subúrbios)
      if (rnd() > Math.max(0.12, 1 - d / (radius * 1.15))) continue;

      const type = FILLER_TYPES[Math.floor(rnd() * FILLER_TYPES.length)];
      const color = BUILDING_COLORS[type] || '#64748b';
      const height = 6 + rnd() * 22 + (d > radius * 0.6 ? 6 : 0);
      const variants = BUILDING_VARIANTS[type] || ['clássico'];
      const variant = variants[Math.floor(rnd() * variants.length)];

      out.push({
        pos: [x, 0, z] as [number, number, number],
        color,
        height,
        type,
        variant,
        box: { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half },
      });
    }
  }
  return out;
}
