/**
 * worldMap — Modelo espacial do Blue World.
 *
 * O mundo tem três áreas:
 *   • MATO (forest)  — zona rural onde o jogador acorda, com trilho para a cidade
 *   • CIDADE (city)  — praça, avenidas, edifícios, venues de eventos
 *   • PORTOS         — ligações entre cidades
 *
 * Tudo aqui é partilhado entre a cena 3D, o minimapa, o GPS e as missões,
 * para que a posição no mapa coincida exatamente com a posição no mundo.
 */

export type AreaId = 'forest' | 'city' | 'port';

export type WorldLocation = {
  id: string;
  name: string;
  area: AreaId;
  x: number;
  z: number;
  icon: string;
  /** cor no minimapa */
  color: string;
  /** descrição mostrada ao chegar */
  blurb: string;
  /** local de eventos (pode ser undefined) */
  eventVenue?: boolean;
};

export type RouteStep = { x: number; z: number };

// ---------- Limites do mundo ----------
/** Raio do núcleo urbano com edifícios */
export const CITY_LIMIT = 460;
/** Limite do mundo jogável (o arquipélago continua) */
export const WORLD_LIMIT = 1400;
export const FOREST_START_Z = 220; // início do mato (a sul, para lá do portão)
export const FOREST_END_Z = 760;
export const GATE_Z = 64; // portão de boas-vindas

// ---------- Trilho do mato até à cidade ----------
export const FOREST_PATH: RouteStep[] = [
  { x: 0, z: 690 },
  { x: 0, z: 600 },
  { x: 14, z: 500 },
  { x: 6, z: 400 },
  { x: 0, z: 320 },
  { x: 0, z: 250 },
  { x: 0, z: 190 },
  { x: 0, z: 128 },
  { x: 0, z: 96 },
  { x: 0, z: GATE_Z },
  { x: 0, z: 44 },
  { x: 0, z: 0 },
];

/** Ponto onde o jogador aparece no primeiro arranque */
export const PLAYER_SPAWN = { x: 0, z: 690 };

// ---------- Localizações ----------
export const LOCATIONS: WorldLocation[] = [
  // ——— MATO ———
  {
    id: 'forest_camp',
    name: 'Acampamento no Mato',
    area: 'forest',
    x: 0,
    z: 258,
    icon: '⛺',
    color: '#a3e635',
    blurb: 'É aqui que acordaste. A estrada de terra segue a norte até Blue City.',
  },
  {
    id: 'forest_well',
    name: 'Poço Antigo',
    area: 'forest',
    x: -34,
    z: 214,
    icon: '💧',
    color: '#38bdf8',
    blurb: 'Água limpa. Os viajantes param aqui para descansar.',
  },
  {
    id: 'forest_orchard',
    name: 'Pomar do Vale',
    area: 'forest',
    x: 38,
    z: 196,
    icon: '🍎',
    color: '#facc15',
    blurb: 'Fruta fresca à venda. Os pomares daqui fornecem a cidade toda.',
  },
  {
    id: 'forest_shrine',
    name: 'Santuário da Estrada',
    area: 'forest',
    x: -22,
    z: 168,
    icon: '⛩️',
    color: '#c084fc',
    blurb: 'Os viajantes deixam oferendas. Trouxe sorte a quem passa.',
    eventVenue: true,
  },

  // ——— CIDADE ———
  {
    id: 'city_gate',
    name: 'Portão de Blue City',
    area: 'city',
    x: 0,
    z: GATE_Z,
    icon: '🚪',
    color: '#22d3ee',
    blurb: 'Bem-vindo a Blue City. A cidade vive de comércio.',
  },
  {
    id: 'city_plaza',
    name: 'Praça da Fonte',
    area: 'city',
    x: 0,
    z: 0,
    icon: '⛲',
    color: '#0ea5e9',
    blurb: 'O coração da cidade. Encontros, negócios e rumores.',
    eventVenue: true,
  },
  {
    id: 'job_center',
    name: 'Mercado de Empregos',
    area: 'city',
    x: -20,
    z: 30,
    icon: '💼',
    color: '#38bdf8',
    blurb: 'Onde as empresas publicam vagas e os cidadãos conseguem trabalho.',
  },
  {
    id: 'land_office',
    name: 'Cartório de Terrenos',
    area: 'city',
    x: 24,
    z: -26,
    icon: '🏘️',
    color: '#22c55e',
    blurb: 'Compra e revenda de lotes. O preço sobe com a boa reputação.',
  },
  {
    id: 'marketplace',
    name: 'Mercado dos Comerciantes',
    area: 'city',
    x: -26,
    z: -22,
    icon: '🛒',
    color: '#e879f9',
    blurb: 'Produtos de todos os comerciantes da cidade.',
    eventVenue: true,
  },
  {
    id: 'bank',
    name: 'Banco Blue',
    area: 'city',
    x: 30,
    z: 12,
    icon: '🏦',
    color: '#eab308',
    blurb: 'Câmbio, crédito e tesouro da prefeitura.',
  },
  {
    id: 'president',
    name: 'Palácio Presidencial',
    area: 'city',
    x: 0,
    z: -26,
    icon: '🏛️',
    color: '#f59e0b',
    blurb: 'Onde se decide o futuro de Blue City.',
    eventVenue: true,
  },
  {
    id: 'club',
    name: 'Clube Noturno',
    area: 'city',
    x: -34,
    z: 40,
    icon: '🎶',
    color: '#d946ef',
    blurb: 'Música, negócios e contactos que só se fazem de noite.',
    eventVenue: true,
  },
  {
    id: 'arena',
    name: 'Arena Blue',
    area: 'city',
    x: 36,
    z: -42,
    icon: '🏟️',
    color: '#8b5cf6',
    blurb: 'Competições, torneios e contratos de patrocínio.',
    eventVenue: true,
  },
  {
    id: 'race_track',
    name: 'Autódromo Blue',
    area: 'city',
    x: 96,
    z: 96,
    icon: '🏁',
    color: '#f43f5e',
    blurb: 'Corridas de carros. Chega primeiro e ganha muito BC.',
    eventVenue: true,
  },
  {
    id: 'cafe',
    name: 'Café do Porto',
    area: 'city',
    x: -14,
    z: -40,
    icon: '☕',
    color: '#a16207',
    blurb: 'O melhor lugar para ouvir rumores de negócio.',
    eventVenue: true,
  },
  {
    id: 'church',
    name: 'Igreja da Luz Divina',
    area: 'city',
    x: 57,
    z: -54,
    icon: '⛪',
    color: '#facc15',
    blurb: 'Portas abertas a todos. Entra e ouve a palavra de Deus.',
    eventVenue: true,
  },

  // ——— AEROPORTO DA BLUE CITY ———
  {
    id: 'airport',
    name: 'Aeroporto da Blue City',
    area: 'city',
    x: 380,
    z: -260,
    icon: '✈️',
    color: '#38bdf8',
    blurb: 'O principal gateway do arquipélago. Bate um SST para levantar voo.',
    eventVenue: true,
  },
  {
    id: 'airport_runway',
    name: 'Pista de Decolagem',
    area: 'city',
    x: 330,
    z: -320,
    icon: '🛫',
    color: '#94a3b8',
    blurb: 'Pista 09/27. De onde os aviões partem para as outras cidades.',
  },
  {
    id: 'airport_control',
    name: 'Torre de Controlo',
    area: 'city',
    x: 424,
    z: -196,
    icon: '🗼',
    color: '#f59e0b',
    blurb: 'Daqui se vê o arquipélago inteiro. A melhor vista de Blue City.',
  },
  {
    id: 'sky_market',
    name: 'Mercado Aéreo',
    area: 'city',
    x: 292,
    z: -212,
    icon: '🛍️',
    color: '#e879f9',
    blurb: 'Negócios que só existem a bordo de um avião. Margens altíssimas.',
  },
  {
    id: 'east_docks',
    name: 'Docas do Leste',
    area: 'city',
    x: 340,
    z: 180,
    icon: '⚓',
    color: '#0ea5e9',
    blurb: 'Cais de carga. É por aqui que entra o dinheiro do arquipélago.',
    eventVenue: true,
  },
  {
    id: 'west_quarry',
    name: 'Pedreira Oeste',
    area: 'city',
    x: -340,
    z: 220,
    icon: '⛏️',
    color: '#a16207',
    blurb: 'Pedra e ferro. Matéria-prima para as fábricas de Blue Industrial.',
  },
  {
    id: 'north_wind',
    name: 'Parque Eólico do Norte',
    area: 'city',
    x: -180,
    z: -420,
    icon: '🌬️',
    color: '#22d3ee',
    blurb: 'As turbinas fornecem energia limpa a toda a cidade.',
  },
  {
    id: 'observatory',
    name: 'Observatório Blue',
    area: 'city',
    x: 240,
    z: 380,
    icon: '🔭',
    color: '#818cf8',
    blurb: 'Para onde se vai ver as estrelas e pensar no futuro.',
    eventVenue: true,
  },
  {
    id: 'industrial_zone',
    name: 'Zona Industrial de Blue City',
    area: 'city',
    x: -90,
    z: 70,
    icon: '🏭',
    color: '#f97316',
    blurb: 'Fábricas, agentes autónomos e negócios em fluxo constante.',
  },
  {
    id: 'new_friend',
    name: 'Casa do Novo Amigo',
    area: 'city',
    x: 62,
    z: 44,
    icon: '🏠',
    color: '#f472b6',
    blurb: 'Um cidadão recém-chegado à cidade quer conhecer-te.',
  },
  {
    id: 'new_market',
    name: 'Mercado dos Empreendedores',
    area: 'city',
    x: 130,
    z: -60,
    icon: '🛍️',
    color: '#22c55e',
    blurb: 'Novo mercado de vendas com agentes que compram automaticamente.',
    eventVenue: true,
  },
  {
    id: 'race_highway',
    name: 'Autoestrada de Corrida',
    area: 'city',
    x: -140,
    z: 140,
    icon: '🏁',
    color: '#f43f5e',
    blurb: 'Reta longa para corridas de alta velocidade.',
    eventVenue: true,
  },
];

export function locationById(id: string): WorldLocation | undefined {
  return LOCATIONS.find((l) => l.id === id);
}

/** Localizações de eventos */
export function eventVenues(): WorldLocation[] {
  return LOCATIONS.filter((l) => l.eventVenue);
}

/**
 * Distância (plana) entre duas posições.
 */
export function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

/**
 * Constrói o caminho (rota) de A até B.
 * Usa o trilho do mato quando o trajeto passa por lá; caso contrário linha reta.
 */
export function buildRoute(from: { x: number; z: number }, to: { x: number; z: number }): RouteStep[] {
  const nearForest = from.z > FOREST_START_Z - 30 || to.z > FOREST_START_Z - 30;

  if (nearForest) {
    // entra no trilho pelo ponto mais próximo
    let entry = FOREST_PATH[0];
    let best = Infinity;
    for (const p of FOREST_PATH) {
      const d = distance(from.x, from.z, p.x, p.z);
      if (d < best) { best = d; entry = p; }
    }
    const idx = FOREST_PATH.indexOf(entry);
    const trail = FOREST_PATH.slice(idx);
    // do trilho até ao destino
    const last = trail[trail.length - 1];
    if (distance(last.x, last.z, to.x, to.z) > 1) {
      trail.push({ x: to.x, z: to.z });
    }
    return [{ x: from.x, z: from.z }, ...trail];
  }

  return [
    { x: from.x, z: from.z },
    { x: to.x, z: to.z },
  ];
}

/**
 * Avança ao longo da rota e devolve o próximo ponto de navegação.
 */
export function nextWaypoint(route: RouteStep[], px: number, pz: number): RouteStep | null {
  if (!route.length) return null;
  for (const p of route) {
    if (distance(px, pz, p.x, p.z) > 4) return p;
  }
  return route[route.length - 1];
}

/** Progresso 0..1 da rota (para a barra do GPS) */
export function routeProgress(route: RouteStep[], px: number, pz: number): number {
  if (route.length < 2) return 1;
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    total += distance(route[i - 1].x, route[i - 1].z, route[i].x, route[i].z);
  }
  if (total === 0) return 1;
  let walked = 0;
  for (let i = 1; i < route.length; i++) {
    const seg = distance(route[i - 1].x, route[i - 1].z, route[i].x, route[i].z);
    const dToEnd = distance(px, pz, route[i].x, route[i].z);
    if (dToEnd > seg) {
      walked += seg;
      continue;
    }
    walked += seg - dToEnd;
    break;
  }
  return Math.max(0, Math.min(1, walked / total));
}

/** Distância restante aproximada até ao destino */
export function remainingDistance(route: RouteStep[], px: number, pz: number): number {
  if (!route.length) return 0;
  let d = 0;
  let started = false;
  for (let i = 0; i < route.length; i++) {
    if (!started) {
      if (distance(px, pz, route[i].x, route[i].z) > 4) { started = true; d += distance(px, pz, route[i].x, route[i].z); }
      else continue;
    } else if (i > 0) {
      d += distance(route[i - 1].x, route[i - 1].z, route[i].x, route[i].z);
    }
  }
  return d;
}

/** Formata a distância de forma legível */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
