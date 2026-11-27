/**
 * interiorLayout — geometria partilhada da SALA 3D (andar dentro de casa/loja).
 * Usada pelo InteriorLayer (render) e pelo PlayerR3F (colisão + porta de saída).
 */
import { INTERIOR_ORIGIN } from './worldBus';

export const ROOM = {
  w: 36, // largura X — mais espaço para andar e receber visitas
  d: 28, // profundidade Z
  h: 8.5, // altura
  x: INTERIOR_ORIGIN.x,
  z: INTERIOR_ORIGIN.z,
};

/** Caixas de colisão das paredes (com espessura) */
export const ROOM_WALLS = [
  { minX: ROOM.x - ROOM.w / 2 - 0.6, maxX: ROOM.x - ROOM.w / 2 + 0.1, minZ: ROOM.z - ROOM.d / 2, maxZ: ROOM.z + ROOM.d / 2 }, // esquerda
  { minX: ROOM.x + ROOM.w / 2 - 0.1, maxX: ROOM.x + ROOM.w / 2 + 0.6, minZ: ROOM.z - ROOM.d / 2, maxZ: ROOM.z + ROOM.d / 2 }, // direita
  { minX: ROOM.x - ROOM.w / 2, maxX: ROOM.x + ROOM.w / 2, minZ: ROOM.z - ROOM.d / 2 - 0.6, maxZ: ROOM.z - ROOM.d / 2 + 0.1 }, // fundo
  { minX: ROOM.x - ROOM.w / 2, maxX: ROOM.x + ROOM.w / 2, minZ: ROOM.z + ROOM.d / 2 - 0.1, maxZ: ROOM.z + ROOM.d / 2 + 0.6 }, // frente
];

/** Porta de saída (frente, centro) — fica na parede da frente */
export const EXIT_DOOR = {
  x: ROOM.x,
  z: ROOM.z + ROOM.d / 2 - 0.4,
  radius: 3.2,
};

/** Bancada/balcão e prateleiras — colisão simples */
export const ROOM_FURNITURE_BOXES = [
  { minX: ROOM.x - 5.5, maxX: ROOM.x + 5.5, minZ: ROOM.z - 3.6, maxZ: ROOM.z - 2.4 }, // balcão ao centro-fundo
  { minX: ROOM.x - 10.5, maxX: ROOM.x - 7.5, minZ: ROOM.z - 1, maxZ: ROOM.z + 6 }, // prateleira esquerda
  { minX: ROOM.x + 7.5, maxX: ROOM.x + 10.5, minZ: ROOM.z - 1, maxZ: ROOM.z + 6 }, // prateleira direita
];

export const ROOM_ALL_BOXES = [...ROOM_WALLS, ...ROOM_FURNITURE_BOXES];

/** Cadeiras/sofás onde o jogador se pode sentar (metadados partilhados). */
export type InteriorSeat = {
  id: string;
  x: number;
  z: number;
  rot: number;
  label: string;
  kind: 'cadeira' | 'sofa' | 'banco';
  themes?: string[];
};

const TABLE_CENTERS: Array<[number, number]> = [
  [-7, 4],
  [0, 5],
  [7, 4],
];

export const INTERIOR_SEATS: InteriorSeat[] = [
  // Cadeiras das mesas (restaurante/hotel)
  ...TABLE_CENTERS.flatMap(([ox, oz], index) => [
    {
      id: `mesa-${index}-esq`,
      x: ROOM.x + ox - 2,
      z: ROOM.z + oz,
      rot: Math.PI / 2,
      label: 'Cadeira da mesa',
      kind: 'cadeira' as const,
      themes: ['restaurant', 'hotel'],
    },
    {
      id: `mesa-${index}-dir`,
      x: ROOM.x + ox + 2,
      z: ROOM.z + oz,
      rot: -Math.PI / 2,
      label: 'Cadeira da mesa',
      kind: 'cadeira' as const,
      themes: ['restaurant', 'hotel'],
    },
  ]),
  // Sofá da casa
  {
    id: 'sofa-casa',
    x: ROOM.x - 6,
    z: ROOM.z + 5.15,
    rot: 0,
    label: 'Sofá',
    kind: 'sofa',
    themes: ['house'],
  },
  // Sala de espera (existe em todos os interiores)
  ...[0, 1, 2, 3].map((i) => ({
    id: `espera-${i}`,
    x: ROOM.x + 2.4 + i * 1.55,
    z: ROOM.z + 6.7,
    rot: Math.PI,
    label: 'Cadeira de espera',
    kind: 'cadeira' as const,
  })),
  // Bancos da igreja — duas filas, virados para o altar.
  ...[-4, 4].flatMap((ox, coluna) =>
    [-3, 0, 3, 6].map((oz, fila) => ({
      id: `igreja-banco-${coluna}-${fila}`,
      x: ROOM.x + ox,
      z: ROOM.z + oz,
      rot: Math.PI,
      label: 'Banco da igreja',
      kind: 'banco' as const,
      themes: ['church'],
    }))
  ),
];

/** Devolve apenas as cadeiras que existem no interior atual. */
export function seatsForInterior(name: string, type?: string): InteriorSeat[] {
  const theme = interiorTheme(name, type);
  return INTERIOR_SEATS.filter((seat) => !seat.themes || seat.themes.includes(theme));
}

/** Detecta que tipo de interior mostrar com base no tipo/nome do prédio */
export function interiorTheme(name: string, type?: string): 'shop' | 'restaurant' | 'bank' | 'factory' | 'hotel' | 'house' | 'church' {
  const t = (type || '').toLowerCase();
  if (t.includes('church') || t.includes('igreja') || t.includes('capela') || t.includes('catedral') || t.includes('basílica') || t.includes('basilica')) return 'church';
  if (t.includes('restaurant')) return 'restaurant';
  if (t.includes('bank')) return 'bank';
  if (t.includes('factory')) return 'factory';
  if (t.includes('hotel')) return 'hotel';
  if (t.includes('market') || t.includes('shop')) return 'shop';
  if (t.includes('residence') || t.includes('house')) return 'house';
  const n = (name || '').toLowerCase();
  if (n.includes('igreja') || n.includes('church') || n.includes('catedral') || n.includes('capela') || n.includes('basílica') || n.includes('basilica') || n.includes('templo')) return 'church';
  if (n.includes('restaur') || n.includes('gourmet') || n.includes('bistr') || n.includes('lanche')) return 'restaurant';
  if (n.includes('banco') || n.includes('bank') || n.includes('financ')) return 'bank';
  if (n.includes('fábrica') || n.includes('fabrica') || n.includes('industrial') || n.includes('factory')) return 'factory';
  if (n.includes('hotel') || n.includes('resort')) return 'hotel';
  if (n.includes('mercado') || n.includes('supermarket') || n.includes('loja') || n.includes('shop') || n.includes('boutique') || n.includes('store')) return 'shop';
  return 'house';
}
