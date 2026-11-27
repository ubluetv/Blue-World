/**
 * dimensions — registo multidimensional do Blue Engine v2.
 *
 * O mundo não é uma única cena plana: existem várias dimensões lógicas,
 * cada uma com o seu shard e capacidade. A dimensão ativa é derivada do
 * estado do worldBus (sem re-renders da cena 3D).
 */
import { worldBus } from './worldBus';

export type WorldDimension = {
  id: string;
  name: string;
  short: string;
  icon: string;
  kind: 'open' | 'instanced' | 'instance';
  shard: string;
  capacity: number;
  color: string;
  description: string;
};

export const WORLD_DIMENSIONS: WorldDimension[] = [
  {
    id: 'overworld',
    name: 'Mundo Aberto',
    short: 'MUNDO',
    icon: '🌍',
    kind: 'open',
    shard: 'shard-0',
    capacity: 5000,
    color: '#22d3ee',
    description: 'O arquipélago completo: cidades, estradas, mar e terra.',
  },
  {
    id: 'interiors',
    name: 'Interiores',
    short: 'INTERIOR',
    icon: '🏠',
    kind: 'instanced',
    shard: 'shard-0',
    capacity: 800,
    color: '#a78bfa',
    description: 'Cada casa, loja e igreja é uma instância independente.',
  },
  {
    id: 'events',
    name: 'Eventos & Arenas',
    short: 'EVENTOS',
    icon: '🎪',
    kind: 'instance',
    shard: 'shard-1',
    capacity: 400,
    color: '#f472b6',
    description: 'Instâncias temporárias para festas, feiras e competições.',
  },
  {
    id: 'skies',
    name: 'Céu & Voo',
    short: 'VOO',
    icon: '✈️',
    kind: 'open',
    shard: 'shard-0',
    capacity: 200,
    color: '#fbbf24',
    description: 'A dimensão aérea, sem limite de altitude.',
  },
];

export function currentDimension(): WorldDimension {
  if (worldBus.interior.inside) return WORLD_DIMENSIONS[1];
  if (worldBus.flight.active) return WORLD_DIMENSIONS[3];
  return WORLD_DIMENSIONS[0];
}

export function dimensionById(id: string): WorldDimension {
  return WORLD_DIMENSIONS.find((d) => d.id === id) || WORLD_DIMENSIONS[0];
}
