/**
 * economyApi — cliente do observatório económico do Blue World.
 *
 * Os dados vêm todos do servidor (SQLite), incluindo a receita de anúncios.
 * O cliente só desenha gráficos — nunca inventa números.
 */
import { apiUrl } from '../config/server';

export type EconomySnapshot = {
  ts: number;
  supplyBC: number;
  wallets: number;
  avgWallet: number;
  gini: number;
  plotsOwned: number;
  plotsTotal: number;
  landVolumeBC: number;
  landTx: number;
  gdp: number;
  treasury: number;
  population: number;
  adRevenueUSD: number;
  adImpressions: number;
  adClicks: number;
  activePlayers: number;
};

export type AdStats = {
  impressions: number;
  clicks: number;
  ctr: number;
  revenueUSD: number;
  ecpmUSD: number;
  today: { impressions: number; clicks: number; revenueUSD: number };
  byPlacement: Array<{ placement: string; impressions: number; clicks: number; revenueUSD: number }>;
};

export type EconomyMarket = {
  bcPerMT: number;
  netBCPerMT: number;
  feePct: number;
  marketCapMT: number;
  inflation24h: number;
  velocity: number;
  landLiquidity: number;
  adEcpmUSD: number;
  adRevenueUSD: number;
};

export type EconomyOverview = {
  ok: boolean;
  engine: string;
  current: EconomySnapshot;
  market: EconomyMarket;
  history: EconomySnapshot[];
  topWallets: Array<{ citizenId: string; blueCoins: number }>;
  ads: AdStats;
  storage: any;
  updatedAt: string;
};

export type AdsConfig = {
  ok: boolean;
  adsense: {
    enabled: boolean;
    client: string;
    slots: Record<string, string>;
  };
  revenue: {
    ecpmUSD: number;
    cpcUSD: number;
    houseCpmBC: number;
  };
};

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { method = 'GET', body } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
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
    const err: any = new Error(data?.error || 'Não foi possível carregar a economia.');
    err.status = res.status;
    throw err;
  }
  return (data ?? {}) as T;
}

let cachedConfig: Promise<AdsConfig> | null = null;

export const economyApi = {
  overview(): Promise<EconomyOverview> {
    return request<EconomyOverview>('/api/economy/overview');
  },

  history(days = 7): Promise<{ ok: boolean; days: number; history: EconomySnapshot[] }> {
    return request(`/api/economy/history?days=${encodeURIComponent(String(days))}`);
  },

  ads(): Promise<{ ok: boolean; stats: AdStats; config: AdsConfig }> {
    return request('/api/economy/ads');
  },

  /** Configuração dos anúncios — cache de sessão para não repetir pedidos. */
  adsConfig(force = false): Promise<AdsConfig> {
    if (!cachedConfig || force) {
      cachedConfig = request<AdsConfig>('/api/economy/ads/config').catch((err) => {
        cachedConfig = null;
        throw err;
      });
    }
    return cachedConfig;
  },

  adEvent(params: {
    placement: string;
    campaignId?: string | null;
    kind: 'impression' | 'click';
  }): Promise<{ ok: boolean; deduped?: boolean; revenueUSD?: number }> {
    return request('/api/economy/ads/event', { method: 'POST', body: params });
  },
};

export function formatBC(n: number): string {
  return `${Math.round(Number(n) || 0).toLocaleString('pt-PT')} BC`;
}

export function formatUSD(n: number): string {
  return `$${(Number(n) || 0).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatCompact(n: number): string {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}
