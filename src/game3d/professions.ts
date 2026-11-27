/**
 * professions — Profissões jogáveis do Blue World.
 *
 * Cada profissão tem mecânicas próprias (não é só "clicar e ganhar"):
 *   • TAXISTA      — recolhe passageiros e leva-os ao destino
 *   • ESTAFETA     — recolhe encomendas e entrega-as nos edifícios
 *   • COMERCIANTE  — monta uma barraca na rua e vende ao passers-by
 *
 * O estado vive no worldBus (fora do React) para não causar re-renders;
 * a UI lê-o por polling leve.
 */

export type ProfessionId = 'taxista' | 'estafeta' | 'comerciante';

export type Profession = {
  id: ProfessionId;
  title: string;
  icon: string;
  employer: string;
  /** salário base por entrega/venda */
  pay: number;
  /** comissão extra por entrega rápida (em BC) */
  tip: number;
  place: string;
  color: string;
  description: string;
  /** o que o jogador tem de fazer */
  howTo: string;
};

export const PROFESSIONS: Profession[] = [
  {
    id: 'taxista',
    title: '🚕 Taxista',
    icon: '🚕',
    employer: 'Cooperativa Táxi Azul',
    pay: 90,
    tip: 40,
    place: 'Toda a cidade',
    color: '#facc15',
    description:
      'Apanha clientes na rua e leva-os ao destino. Quanto mais longe a viagem, mais ganha.',
    howTo: 'Conduz com um carro. Perto de um passageiro, aparece a bandeira ✋ — carrega E para o apanhar.',
  },
  {
    id: 'estafeta',
    title: '📦 Estafeta',
    icon: '📦',
    employer: 'Blue Logistics',
    pay: 70,
    tip: 30,
    place: 'Centro e Districts',
    color: '#38bdf8',
    description:
      'Recolhe encomendas no centro e entrega-as nos edifícios. Pagas por entrega concluída.',
    howTo: 'Encomenda aparece no GPS. Leva-a ao prédio indicado e carrega E para entregar.',
  },
  {
    id: 'comerciante',
    title: '🛒 Comerciante Ambulante',
    icon: '🛒',
    employer: 'Feira Livre de Blue City',
    pay: 35,
    tip: 15,
    place: 'Avenida Principal',
    color: '#e879f9',
    description:
      'Monta uma barraca na rua e vende aos passers-by. Cada cliente que pára compra.',
    howTo: 'Coloca a barraca numa rua movimentada. NPC param, compram e tu acumulas dinheiro.',
  },
];

/** Passageiro a caminho */
export type TaxiPassenger = {
  id: string;
  name: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  /** destino em texto */
  destination: string;
  /** distância percorrida */
  distance: number;
  /** preço combinado */
  fare: number;
  /** progresso 0..1 */
  progress: number;
  /** estado */
  state: 'esperando' | 'a bordo' | 'entregue';
};

/** Encomenda em curso */
export type Delivery = {
  id: string;
  item: string;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  destination: string;
  reward: number;
  progress: number;
  state: 'recolhida' | 'entregue';
};

/** Barraca de rua */
export type StreetStall = {
  id: string;
  x: number;
  z: number;
  product: string;
  price: number;
  stock: number;
  sold: number;
  earnings: number;
  customers: number;
};

/** Nomes de produtos para as encomendas */
export const DELIVERY_ITEMS = [
  'Caixa de.Peças',
  'Encomenda de documentos',
  'Carga de roupa',
  'Saco de ingredientes frescos',
  'Peça de mobiliário',
  'Embalagem de roupa',
  'Material de escritório',
  'Bateria para veículos',
];

/** Nomes de destinos */
export const DESTINATIONS = [
  'Palácio Presidencial',
  'Banco Blue',
  'Arena Blue',
  'Mercado dos Comerciantes',
  'Café do Porto',
  'Aeroporto da Blue City',
  'Clube Noturno',
  'Centro de Conferências',
  'Hospital Municipal',
  'Hotel das Palmeiras',
];

/** Calcula a tarifa de táxi pela distância */
export function taxiFare(distance: number): number {
  return Math.round(40 + distance * 0.55);
}

/** Calcula a recompensa de uma entrega */
export function deliveryReward(distance: number, onTime: boolean): number {
  const base = Math.round(45 + distance * 0.35);
  return base + (onTime ? 30 : 0);
}
