/**
 * cityWorld — Onde cada cidade vive no arquipélago 3D.
 *
 * As seis cidades são áreas reais do mesmo mundo — viaja-se de carro,
 * de avião ou a pé. Não há limite de mapa: entre elas há mato,
 * estradas e enlaces.
 */

export type CityWorldPosition = {
  cityId: string;
  name: string;
  x: number;
  z: number;
  /** raio da área urbana desenhada */
  radius: number;
  /** cor no mapa mundo */
  color: string;
  icon: string;
};

export const CITY_WORLD_POSITIONS: CityWorldPosition[] = [
  { cityId: 'blue-city', name: 'Blue City', x: 0, z: 0, radius: 460, color: '#38bdf8', icon: '🏙️' },
  { cityId: 'blue-beach', name: 'Blue Beach', x: 640, z: -580, radius: 380, color: '#fb923c', icon: '🏖️' },
  { cityId: 'blue-industrial', name: 'Blue Industrial', x: -580, z: 540, radius: 400, color: '#f97316', icon: '🏭' },
  { cityId: 'blue-island', name: 'Blue Island', x: -720, z: -260, radius: 340, color: '#14b8a6', icon: '🏝️' },
  { cityId: 'blue-capital', name: 'Blue Capital', x: 140, z: 700, radius: 400, color: '#a78bfa', icon: '🏛️' },
  { cityId: 'blue-metropolis', name: 'Blue Metropolis', x: 760, z: 200, radius: 420, color: '#e879f9', icon: '🌃' },
];

export function cityWorldPosition(cityId: string): CityWorldPosition | undefined {
  return CITY_WORLD_POSITIONS.find((c) => c.cityId === cityId);
}

/** A que cidade pertence uma posição do mundo? */
export function cityAt(x: number, z: number): CityWorldPosition | undefined {
  let best: CityWorldPosition | undefined;
  let bestDist = Infinity;
  for (const c of CITY_WORLD_POSITIONS) {
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < c.radius * 1.25 && d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

/** Ligações (estradas) entre cidades — mostrado no minimapa mundo */
export const CITY_ROADS: { from: string; to: string }[] = [
  { from: 'blue-city', to: 'blue-beach' },
  { from: 'blue-city', to: 'blue-industrial' },
  { from: 'blue-city', to: 'blue-island' },
  { from: 'blue-city', to: 'blue-capital' },
  { from: 'blue-city', to: 'blue-metropolis' },
  { from: 'blue-beach', to: 'blue-metropolis' },
  { from: 'blue-industrial', to: 'blue-capital' },
];

/** Distância de visibilidade — evita desenhar 6 cidades ao mesmo tempo */
export const CITY_CULL_DISTANCE = 820;
