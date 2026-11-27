/**
 * missions — Trilha de missões do Blue World.
 *
 * A missão ativa é sempre uma "fita" com objetivo, destino no mapa e recompensa.
 * O GPS (minimapa + seta 3D) aponta para o destino da missão atual.
 */

export type MissionObjective = {
  /** texto curto mostrado no tracker */
  label: string;
  /** destino no mapa (id de LOCATIONS) */
  targetLocationId: string;
  /** raio de chegada, em metros do mundo */
  radius: number;
  /** ação extra a exigir (ex.: 'accept_job', 'buy_land') */
  action?: 'none' | 'accept_job' | 'buy_land' | 'sell_land' | 'list_product' | 'talk_npc' | 'enter_building' | 'buy_car';
  /** ação disputada ao NPC (não conta se o NPC a fez primeiro) */
  contested?: boolean;
};

export type Mission = {
  id: string;
  chapter: number;
  title: string;
  story: string;
  objectives: MissionObjective[];
  rewardBC: number;
  rewardReputation: number;
  /** recompensa especial: um terreno livre é atribuído ao cidadão */
  rewardLand?: boolean;
};

export const MISSIONS: Mission[] = [
  {
    id: 'm1-chegada',
    chapter: 1,
    title: 'A estrada para Blue City',
    story:
      'Acordaste num acampamento no mato, a sul do arquipélago. Sem dinheiro, sem contactos — apenas a estrada de terra que sobe até à cidade. Segue-a.',
    objectives: [
      { label: 'Chega ao Portão de Blue City', targetLocationId: 'city_gate', radius: 14, action: 'none' },
      { label: 'Entra na Praça da Fonte', targetLocationId: 'city_plaza', radius: 16, action: 'none' },
    ],
    rewardBC: 150,
    rewardReputation: 5,
  },
  {
    id: 'm2-emprego',
    chapter: 1,
    title: 'Primeiro salário',
    story:
      'A cidade vive do trabalho de cada um. Procura uma vaga no Mercado de Empregos — o primeiro salário paga o_logger de cidade, o taxi e o café.',
    objectives: [
      { label: 'Vai ao Mercado de Empregos', targetLocationId: 'job_center', radius: 14, action: 'none' },
      { label: 'Aceita uma vaga', targetLocationId: 'job_center', radius: 14, action: 'accept_job' },
    ],
    rewardBC: 250,
    rewardReputation: 10,
  },
  {
    id: 'm3-terreno',
    chapter: 1,
    title: 'O primeiro negócio',
    story:
      'Com algum dinheiro juntado, compra um terreno no Cartório de Terrenos. Terreno comprado vale mais quando a reputação sobe — é assim que nasce um império.',
    objectives: [
      { label: 'Vai ao Cartório de Terrenos', targetLocationId: 'land_office', radius: 14, action: 'none' },
      { label: 'Compra o teu primeiro terreno', targetLocationId: 'land_office', radius: 14, action: 'buy_land' },
    ],
    rewardBC: 400,
    rewardReputation: 15,
    rewardLand: true,
  },
  {
    id: 'm4-mercado',
    chapter: 2,
    title: 'Espaço no mercado',
    story:
      'As empresas anunciam produtos no Mercado dos Comerciantes. Cria o teu próprio anúncio e vê o teu nome nos caminhos da cidade.',
    objectives: [
      { label: 'Vai ao Mercado dos Comerciantes', targetLocationId: 'marketplace', radius: 14, action: 'none' },
      { label: 'Publica o teu primeiro anúncio', targetLocationId: 'marketplace', radius: 14, action: 'list_product' },
    ],
    rewardBC: 600,
    rewardReputation: 20,
  },
  {
    id: 'm5-carro',
    chapter: 2,
    title: 'As rodas da cidade',
    story:
      'Um carro próprio muda a forma de viver a cidade: entregas mais rápidas, mais gigs, mais liberdade.',
    objectives: [
      { label: 'Vai ao Stand de Carros', targetLocationId: 'city_plaza', radius: 18, action: 'none' },
      { label: 'Compra o teu primeiro carro', targetLocationId: 'city_plaza', radius: 18, action: 'buy_car' },
    ],
    rewardBC: 800,
    rewardReputation: 25,
  },
  {
    id: 'm6-presidencia',
    chapter: 3,
    title: 'Disputar o Palácio',
    story:
      'Para candidato à presidência de Blue City precisas de saldo, reputação e apoio. A partir daqui, cada passo conta.',
    objectives: [
      { label: 'Vai ao Palácio Presidencial', targetLocationId: 'president', radius: 16, action: 'none' },
      { label: 'Apreenta a tua candidatura', targetLocationId: 'president', radius: 16, action: 'none' },
    ],
    rewardBC: 2000,
    rewardReputation: 50,
    rewardLand: true,
  },
];

/** Missão inicial (primeira vez que o jogador entra no jogo) */
export const FIRST_MISSION_ID = 'm1-chegada';

/** Saldo mínimo para候选 à presidência */
export const PRESIDENCY_MIN_BALANCE = 250000;
export const PRESIDENCY_MIN_REPUTATION = 70;

/** Missão atual por índice */
export function missionAt(index: number): Mission | undefined {
  return MISSIONS[Math.max(0, Math.min(index, MISSIONS.length - 1))];
}

/** Próxima missão depois de `id` */
export function nextMissionId(id: string): string | null {
  const i = MISSIONS.findIndex((m) => m.id === id);
  if (i < 0 || i >= MISSIONS.length - 1) return null;
  return MISSIONS[i + 1].id;
}

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}

/**
 * Estado do jogador quanto às missões.
 */
export type MissionState = {
  currentId: string;
  objectiveIndex: number;
  completed: string[];
  claimed: string[];
};

export function initialMissionState(): MissionState {
  return { currentId: FIRST_MISSION_ID, objectiveIndex: 0, completed: [], claimed: [] };
}

/** Verifica se o estado atual da missão satisfaz o objetivo */
export function objectiveSatisfied(
  state: MissionState,
  objective: MissionObjective,
  ctx: {
    distanceToTarget: number;
    actionDone?: boolean;
  }
): boolean {
  const inRange = ctx.distanceToTarget <= objective.radius;
  if (objective.action === 'none') return inRange;
  // ações que exigem estar no local E ter feito a ação
  return inRange && !!ctx.actionDone;
}
