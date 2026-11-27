/**
 * worldApi — cliente da API do mundo persistente (Engine v2).
 *
 * Toda a compra de terreno e construção passa pelo servidor, que é a fonte
 * de verdade (carteira e propriedade em SQLite). Se o servidor estiver fora
 * (ou o utilizador for visitante sem conta), cai de volta para o estado
 * local do GameContext para não bloquear ninguém.
 */
import { apiUrl } from '../config/server';

export type WorldState = {
  engine: string;
  dimensions: Array<{
    id: string;
    name: string;
    kind: string;
    shard: string;
    capacity: number;
    description: string;
  }>;
  evolution: Array<{
    cityId: string;
    stage: number;
    population: number;
    gdp: number;
    treasury: number;
    updatedAt: string;
  }>;
  me?: any;
  events: any[];
  stats: any;
};

export type WorldPlots = { plots: any[] };
export type WorldEvolution = { evolution: WorldState['evolution'] };
export type WorldEvents = { events: any[] };
export type WorldMe = {
  citizenId: string;
  name: string;
  wallet: { userId: string; citizenId: string; blueCoins: number; reputation: number; updatedAt: string };
  plots: any[];
  dimensions: any[];
  evolution: any[];
  events: any[];
};

export type BuyLandResponse =
  | { ok: true; plot: any; wallet: any; transactionId: number }
  | { ok: false; error: string; message: string };

export type BuildResponse =
  | { ok: true; plot: any; wallet: any; building: any }
  | { ok: false; error: string; message: string };

async function request<T>(path: string, options: { method?: string; body?: unknown; token?: string | null } = {}) {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl(path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    const err: any = new Error(data?.error || 'Não foi possível concluir o pedido.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return (data ?? {}) as T;
}

export const worldApi = {
  /** Estado geral do mundo: dimensões, evolução, eventos. */
  state(): Promise<WorldState> {
    return request<WorldState>('/api/world/state');
  },

  /** Todos os terrenos (opcionalmente filtrados por cidade). */
  plots(cityId?: string): Promise<WorldPlots> {
    const url = cityId ? `/api/world/plots?cityId=${encodeURIComponent(cityId)}` : '/api/world/plots';
    return request<WorldPlots>(url);
  },

  /** Evolução das cidades (população, PIB, tesouro). */
  evolution(): Promise<WorldEvolution> {
    return request<WorldEvolution>('/api/world/evolution');
  },

  /** Memória do mundo (últimos eventos). */
  events(limit = 30, cityId?: string): Promise<WorldEvents> {
    const url =
      cityId !== undefined ? `/api/world/events?limit=${limit}&cityId=${encodeURIComponent(cityId)}` : `/api/world/events?limit=${limit}`;
    return request<WorldEvents>(url);
  },

  /** Carteira + terrenos do cidadão autenticado. */
  me(token: string): Promise<WorldMe> {
    return request<WorldMe>('/api/world/me', { token });
  },

  /** Compra atómica de terreno (servidor valida saldo e propriedade). */
  buyLand(token: string, plotId: string): Promise<BuyLandResponse> {
    return request<BuyLandResponse>('/api/world/land/buy', { method: 'POST', token, body: { plotId } });
  },

  /** Construção atómica no terreno próprio. */
  buildOnPlot(token: string, plotId: string, type: string, name: string): Promise<BuildResponse> {
    return request<BuildResponse>('/api/world/land/build', {
      method: 'POST',
      token,
      body: { plotId, type, name },
    });
  },

  /** Concede o terreno recompensa de uma missão concluída. */
  claimMissionLand(token: string, missionId: string, cityId?: string): Promise<{ ok: boolean; plot?: any; message?: string }> {
    return request('/api/world/mission/reward-land', {
      method: 'POST',
      token,
      body: { missionId, cityId },
    });
  },

  /** Regista o resultado de uma corrida e credita o prémio. */
  raceReward(token: string, prizeBC: number, position: number, trackId: string): Promise<{ ok: boolean; paid?: number; message?: string }> {
    return request('/api/world/race/reward', {
      method: 'POST',
      token,
      body: { prizeBC, position, trackId },
    });
  },

  /** Saúde do data center / engine. */
  health(): Promise<{ status: string; storage: any; dimensions: number; time: string }> {
    return request('/api/world/health');
  },
};


