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
  // ——— Capítulo 4: conhecer o presidente, novos amigos e indústria ———
  {
    id: 'm7-presidente-escritorio',
    chapter: 4,
    title: 'Um café com o Presidente',
    story:
      'O Presidente Municipal recebe cidadãos no seu gabinete. Vai conhecê-lo — cada visita aumenta a tua influência na cidade.',
    objectives: [
      { label: 'Vai ao Palácio Presidencial', targetLocationId: 'president', radius: 16, action: 'none' },
      { label: 'Conversa com o Presidente', targetLocationId: 'president', radius: 16, action: 'talk_npc' },
    ],
    rewardBC: 2500,
    rewardReputation: 20,
  },
  {
    id: 'm8-novo-amigo',
    chapter: 4,
    title: 'Um novo amigo na cidade',
    story:
      'Um cidadão recém-chegado à cidade não conhece ninguém. Vai até casa dele e faze-o sentir-se em casa.',
    objectives: [
      { label: 'Vai à casa do novo amigo', targetLocationId: 'new_friend', radius: 14, action: 'none' },
      { label: 'Conhece o novo amigo', targetLocationId: 'new_friend', radius: 14, action: 'talk_npc' },
    ],
    rewardBC: 1500,
    rewardReputation: 15,
  },
  {
    id: 'm9-industria',
    chapter: 4,
    title: 'O coração industrial',
    story:
      'Blue Industrial nunca dorme. Conhece a zona fabril e descobre como os agentes autónomos produzem e vendem sem parar.',
    objectives: [
      { label: 'Vai à Zona Industrial', targetLocationId: 'industrial_zone', radius: 18, action: 'none' },
      { label: 'Fala com o capataz', targetLocationId: 'industrial_zone', radius: 18, action: 'talk_npc' },
    ],
    rewardBC: 3200,
    rewardReputation: 18,
  },
  {
    id: 'm10-mudanca-cidade',
    chapter: 5,
    title: 'Mudar de cidade',
    story:
      'O arquipélago tem seis cidades, cada uma com a sua identidade. Chama um táxi e visita outra cidade: novos mercados, novos agentes, novas oportunidades.',
    objectives: [
      { label: 'Vai ao Aeroporto', targetLocationId: 'airport', radius: 20, action: 'none' },
      { label: 'Viaja para outra cidade', targetLocationId: 'airport', radius: 20, action: 'enter_building' },
    ],
    rewardBC: 4000,
    rewardReputation: 25,
    rewardLand: true,
  },
  {
    id: 'm11-recorde-corrida',
    chapter: 5,
    title: 'Novos recordes na estrada',
    story:
      'Há uma nova autoestrada de corrida e um mercado de empreendedores. Bate um recorde, ganha massa corporal e desbloqueia itens.',
    objectives: [
      { label: 'Vai à Autoestrada de Corrida', targetLocationId: 'race_highway', radius: 18, action: 'none' },
      { label: 'Corre e bate um recorde', targetLocationId: 'race_highway', radius: 18, action: 'buy_car' },
      { label: 'Visita o novo mercado', targetLocationId: 'new_market', radius: 18, action: 'list_product' },
    ],
    rewardBC: 6000,
    rewardReputation: 35,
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
