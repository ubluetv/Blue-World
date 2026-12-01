/**
 * adSlots — Espaços de anúncio do Blue World.
 *
 * Como o Google Ads, mas dentro do mundo: empresas pagam para ter os seus
 * produtos visíveis nos caminhos da cidade. O anunciante paga por espaço
 * (budget) e por clique (CPC); o ganho vem dos utilizadores que compram.
 */

export type AdSlotCategory = 'restaurante' | 'loja' | 'imoveis' | 'tecnologia' | 'transporte' | 'moda' | 'eventos';

export type AdSlot = {
  id: string;
  title: string;
  /** empresa proprietária do espaço */
  company: string;
  category: AdSlotCategory;
  description: string;
  /** espaço de是否是 único */
  locationId: string;
  /** custo do espaço (BC) */
  budgetBC: number;
  /** custo por clique (BC) */
  cpcBC: number;
  /** impressões históricas do espaço */
  impressions: number;
  /** cliques históricos do espaço */
  clicks: number;
  icon: string;
  color: string;
  active: boolean;
};

export type AdCampaign = {
  id: string;
  slotId: string;
  advertiser: string;
  title: string;
  body: string;
  budgetBC: number;
  spentBC: number;
  clicks: number;
  impressions: number;
  status: 'ativa' | 'pausada' | 'terminada';
  cpcBC: number;
  createdAt: number;
};

export const AD_SLOT_CATALOG: AdSlot[] = [
  {
    id: 'slot-plaza',
    title: 'Praça da Fonte — Ecrã Principal',
    company: 'Câmara Municipal de Blue City',
    category: 'eventos',
    description: 'O maior fluxo de passantes da cidade. Ideal para lançamentos de marcas.',
    locationId: 'city_plaza',
    budgetBC: 5000,
    cpcBC: 40,
    impressions: 184200,
    clicks: 7420,
    icon: '📣',
    color: '#38bdf8',
    active: true,
  },
  {
    id: 'slot-market',
    title: 'Mercado dos Comerciantes — Vitrine',
    company: 'Associação dos Comerciantes',
    category: 'loja',
    description: 'Quem entra no mercado quer comprar. O anúncio aparece no corredor principal.',
    locationId: 'marketplace',
    budgetBC: 3200,
    cpcBC: 28,
    impressions: 96400,
    clicks: 5180,
    icon: '🏪',
    color: '#e879f9',
    active: true,
  },
  {
    id: 'slot-gate',
    title: 'Portão da Cidade — Portal',
    company: 'Turismo Blue World',
    category: 'transporte',
    description: 'Todos os viajantes que chegam a Blue City vêem este anúncio.',
    locationId: 'city_gate',
    budgetBC: 4200,
    cpcBC: 34,
    impressions: 142000,
    clicks: 6010,
    icon: '🚪',
    color: '#22d3ee',
    active: true,
  },
  {
    id: 'slot-arena',
    title: 'Arena Blue — Faixa de Patrocínio',
    company: 'Arena Blue Entertainment',
    category: 'eventos',
    description: 'Patrocínio de eventos desportivos e e-sports. Público jovem e comprador.',
    locationId: 'arena',
    budgetBC: 6500,
    cpcBC: 55,
    impressions: 228000,
    clicks: 9840,
    icon: '🏟️',
    color: '#8b5cf6',
    active: true,
  },
  {
    id: 'slot-cafe',
    title: 'Café do Porto — Menu Digital',
    company: 'Café do Porto',
    category: 'restaurante',
    description: 'Aqui é onde os negócios começam. Público empresarial.',
    locationId: 'cafe',
    budgetBC: 1800,
    cpcBC: 18,
    impressions: 42300,
    clicks: 2210,
    icon: '☕',
    color: '#a16207',
    active: true,
  },
  {
    id: 'slot-bank',
    title: 'Banco Blue — Mailing de Clientes',
    company: 'Banco Blue',
    category: 'imoveis',
    description: 'Acesso direto a quem tem dinheiro para investir.',
    locationId: 'bank',
    budgetBC: 4800,
    cpcBC: 45,
    impressions: 58600,
    clicks: 2740,
    icon: '🏦',
    color: '#eab308',
    active: true,
  },
  {
    id: 'slot-president',
    title: 'Palácio Presidencial — Agenda Pública',
    company: 'Gabinete da Presidência',
    category: 'imoveis',
    description: 'Visibilidade junto de quem decide o futuro da cidade.',
    locationId: 'president',
    budgetBC: 8000,
    cpcBC: 70,
    impressions: 31700,
    clicks: 1890,
    icon: '🏛️',
    color: '#f59e0b',
    active: true,
  },
  {
    id: 'slot-cars',
    title: 'Stand de Carros — Painel',
    company: 'Rui Blue Automóveis',
    category: 'transporte',
    description: 'Mostruário ao ar livre. Ideal para veículos e acessórios.',
    locationId: 'city_plaza',
    budgetBC: 2600,
    cpcBC: 22,
    impressions: 71200,
    clicks: 3140,
    icon: '🚗',
    color: '#94a3b8',
    active: true,
  },
  {
    id: 'slot-tech',
    title: 'Campus Quântico — Parcerias',
    company: 'Blue Metropolis Tech',
    category: 'tecnologia',
    description: 'Parcerias com startups e引用日期 com o Silicon Blue.',
    locationId: 'marketplace',
    budgetBC: 5500,
    cpcBC: 48,
    impressions: 38900,
    clicks: 2210,
    icon: '💻',
    color: '#818cf8',
    active: true,
  },
  {
    id: 'slot-fashion',
    title: 'Praça da Fonte — Barraca de Moda',
    company: 'Ateliê Blue Horizon',
    category: 'moda',
    description: 'Espaço para marcas de roupa, calçado e acessórios.',
    locationId: 'city_plaza',
    budgetBC: 2200,
    cpcBC: 20,
    impressions: 48300,
    clicks: 2670,
    icon: '👕',
    color: '#f472b6',
    active: true,
  },
];

export const INITIAL_CAMPAIGNS: AdCampaign[] = [
  {
    id: 'camp-01',
    slotId: 'slot-market',
    advertiser: 'Blue Gourmet Lounge & Bistrô',
    title: 'Jantar no Bistrô — 20% de desconto',
    body: 'Cozinha francesa contemporânea no Centro Gastronómico. Reserva já.',
    budgetBC: 1200,
    spentBC: 860,
    clicks: 143,
    impressions: 2150,
    status: 'ativa',
    cpcBC: 18,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'camp-02',
    slotId: 'slot-plaza',
    advertiser: 'Blue Motors',
    title: 'Veículos elétricos a 30% de desconto',
    body: 'O primeiro carro elétrico de Blue City. Entrega em 48h.',
    budgetBC: 2000,
    spentBC: 1420,
    clicks: 96,
    impressions: 1840,
    status: 'ativa',
    cpcBC: 32,
    createdAt: Date.now() - 86400000 * 6,
  },
  {
    id: 'camp-03',
    slotId: 'slot-cafe',
    advertiser: 'Café do Porto',
    title: 'Café para quem negocia',
    body: 'O ponto de reunião dosInvestors de Blue City. Meetings todos os dias.',
    budgetBC: 600,
    spentBC: 420,
    clicks: 88,
    impressions: 690,
    status: 'pausada',
    cpcBC: 14,
    createdAt: Date.now() - 86400000 * 9,
  },
];

export const MIN_AD_BUDGET = 100;
export const MAX_AD_BUDGET = 50000;

/** Valida e cria uma campanha a partir dos dados do formulário */
export function createCampaign(input: {
  slotId: string;
  advertiser: string;
  title: string;
  body: string;
  budgetBC: number;
  cpcBC?: number;
}): { campaign: AdCampaign | null; error?: string } {
  const slot = AD_SLOT_CATALOG.find((s) => s.id === input.slotId);
  if (!slot) return { campaign: null, error: 'Espaço de anúncio inexistente.' };
  if (!input.advertiser?.trim()) return { campaign: null, error: 'Indique o nome do anunciante.' };
  if (!input.title?.trim() || input.title.trim().length < 4) return { campaign: null, error: 'O título precisa de pelo menos 4 caracteres.' };
  if (!input.body?.trim() || input.body.trim().length < 10) return { campaign: null, error: 'O texto precisa de pelo menos 10 caracteres.' };
  if (!Number.isFinite(input.budgetBC) || input.budgetBC < MIN_AD_BUDGET) return { campaign: null, error: `Orçamento mínimo: ${MIN_AD_BUDGET} BC.` };
  if (input.budgetBC > MAX_AD_BUDGET) return { campaign: null, error: `Orçamento máximo: ${MAX_AD_BUDGET} BC.` };

  const cpc = Math.min(Math.max(1, Math.round(input.cpcBC ?? slot.cpcBC)), slot.cpcBC);
  const campaign: AdCampaign = {
    id: `camp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    slotId: slot.id,
    advertiser: input.advertiser.trim(),
    title: input.title.trim(),
    body: input.body.trim(),
    budgetBC: Math.round(input.budgetBC),
    spentBC: 0,
    clicks: 0,
    impressions: 0,
    status: 'ativa',
    cpcBC: cpc,
    createdAt: Date.now(),
  };
  return { campaign };
}

/**
 * Simula tráfego num anúncio: devolve o número de cliques gerados
 * e a receita para o anunciante.
 */
export function simulateTraffic(campaign: AdCampaign, slot: AdSlot): { clicks: number; revenue: number } {
  if (campaign.status !== 'ativa') return { clicks: 0, revenue: 0 };
  const remaining = campaign.budgetBC - campaign.spentBC;
  if (remaining <= 0) return { clicks: 0, revenue: 0 };

  const impressions = Math.round(8 + Math.random() * 26);
  const clickRate = 0.04 + Math.random() * 0.07;
  let clicks = Math.round(impressions * clickRate);
  let spend = clicks * campaign.cpcBC;
  if (spend > remaining) {
    clicks = Math.floor(remaining / campaign.cpcBC);
    spend = clicks * campaign.cpcBC;
  }
  return { clicks, revenue: Math.min(spend, remaining) };
}

/** ROI da campanha em % */
export function campaignROI(c: AdCampaign): number {
  if (c.spentBC <= 0) return 0;
  // cada clique converte com ~18% e gera 45 BC de receita bruta
  const gross = c.clicks * 0.18 * 45;
  return ((gross - c.spentBC) / c.spentBC) * 100;
}

/** Formata valores em Blue Coins (pt-PT) */
export function formatBC(n: number): string {
  return `${Math.round(n).toLocaleString('pt-PT')} BC`;
}
