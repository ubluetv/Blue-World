/**
 * cityEvents — Eventos que acontecem nosvenues da cidade.
 *
 * Cada evento tem local, hora, preço de entrada e reward.
 * O jogador pode aderir e receber recompensas (BC, reputação, contactos).
 */

export type EventCategory = 'negocios' | 'cultura' | 'desporto' | 'tecnologia' | 'social';

export type CityEvent = {
  id: string;
  title: string;
  category: EventCategory;
  /** venue (id de LOCATIONS) */
  locationId: string;
  icon: string;
  description: string;
  /** hora do dia (0-23) */
  hour: number;
  /** duração em horas de jogo */
  duration: number;
  /** custo de entrada em BC (0 = gratuito) */
  entryBC: number;
  /** reward em BC ao participar */
  rewardBC: number;
  /** reward em reputação */
  rewardReputation: number;
  /** participantes atuais / máximo */
  attendees: number;
  maxAttendees: number;
  /** quem organiza */
  host: string;
  /** se é gratuito */
  free: boolean;
};

export const cityEvents: CityEvent[] = [
  {
    id: 'ev-forum',
    title: 'Fórum de Investimento Blue',
    category: 'negocios',
    locationId: 'city_plaza',
    icon: '💼',
    description:
      'Empresários de todas as cidades apresentam os seus números e procuram parceiros. A melhor Networking de Blue City.',
    hour: 10,
    duration: 3,
    entryBC: 0,
    rewardBC: 120,
    rewardReputation: 8,
    attendees: 42,
    maxAttendees: 80,
    host: 'Câmara de Comércio',
    free: true,
  },
  {
    id: 'ev-nightclub',
    title: 'Noite Aberta no Clube Noturno',
    category: 'cultura',
    locationId: 'club',
    icon: '🎶',
    description:
      'DJ, bebidas e os contactos que só se fazem depois das 22h. A reputação sobe no círculo certo.',
    hour: 22,
    duration: 4,
    entryBC: 150,
    rewardBC: 90,
    rewardReputation: 15,
    attendees: 118,
    maxAttendees: 150,
    host: 'Clube Noturno Marina',
    free: false,
  },
  {
    id: 'ev-tournament',
    title: 'Torneio de e-Sports da Arena Blue',
    category: 'desporto',
    locationId: 'arena',
    icon: '🏟️',
    description:
      'Dezoito equipas, um prémio de 50.000 BC e público às milhares. Patrocinadores à procura de visibilidade.',
    hour: 18,
    duration: 5,
    entryBC: 200,
    rewardBC: 250,
    rewardReputation: 18,
    attendees: 164,
    maxAttendees: 200,
    host: 'Arena Blue',
    free: false,
  },
  {
    id: 'ev-launch',
    title: 'Lançamento do Blue Mind Core',
    category: 'tecnologia',
    locationId: 'marketplace',
    icon: '🚀',
    description:
      'Apresentação da nova geração de inteligência artificial do arquipélago. Convites para investidores.',
    hour: 15,
    duration: 2,
    entryBC: 0,
    rewardBC: 180,
    rewardReputation: 12,
    attendees: 67,
    maxAttendees: 120,
    host: 'Blue Metropolis Tech',
    free: true,
  },
  {
    id: 'ev-coffee',
    title: 'Café da Manhã de Negócios',
    category: 'social',
    locationId: 'cafe',
    icon: '☕',
    description:
      'Pequenas conversas que valem grandes contratos. O Café do Porto é o lugar onde tudo se decide de manhã.',
    hour: 8,
    duration: 2,
    entryBC: 30,
    rewardBC: 60,
    rewardReputation: 6,
    attendees: 28,
    maxAttendees: 40,
    host: 'Café do Porto',
    free: false,
  },
  {
    id: 'ev-council',
    title: 'Conselho Municipal Aberto',
    category: 'negocios',
    locationId: 'president',
    icon: '🏛️',
    description:
      'A Prefeitura ouve os cidadãos sobre os próximos orçamentos. Quem fala bem, ganhaبينcraft influence.',
    hour: 11,
    duration: 3,
    entryBC: 0,
    rewardBC: 300,
    rewardReputation: 25,
    attendees: 54,
    maxAttendees: 100,
    host: 'Palácio Presidencial',
    free: true,
  },
  {
    id: 'ev-market-day',
    title: 'Feira de Artesanato do Porto',
    category: 'cultura',
    locationId: 'forest_orchard',
    icon: '🍎',
    description:
      'Produtores do vale vendem o que a cidade consome. Ideal para quem quer comprar a preço e revender.',
    hour: 9,
    duration: 6,
    entryBC: 0,
    rewardBC: 140,
    rewardReputation: 7,
    attendees: 76,
    maxAttendees: 150,
    host: 'Associação do Vale',
    free: true,
  },
  {
    id: 'ev-shrine',
    title: 'Bênção da Estrada',
    category: 'social',
    locationId: 'forest_shrine',
    icon: '⛩️',
    description:
      'Os viajantes acendem velas antes de entrar na cidade. Trouxe sorte a quem parte.',
    hour: 6,
    duration: 2,
    entryBC: 0,
    rewardBC: 80,
    rewardReputation: 5,
    attendees: 19,
    maxAttendees: 60,
    host: 'Guardiões do Caminho',
    free: true,
  },
];

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  negocios: 'Negócios',
  cultura: 'Cultura',
  desporto: 'Desporto',
  tecnologia: 'Tecnologia',
  social: 'Social',
};

/** Eventos que estão a decorrer agora (dentro da hora do jogo) */
export function eventsAt(hour: number): CityEvent[] {
  return cityEvents.filter(
    (e) => hour >= e.hour && hour < e.hour + e.duration
  );
}

/** Eventos que começam dentro de X horas */
export function upcomingEvents(hour: number): CityEvent[] {
  return cityEvents.filter((e) => e.hour > hour && e.hour - hour <= 6);
}
