/**
 * economy — observatório económico do Blue World.
 *
 * O servidor é a fonte de verdade: lê a carteira SQLite, os terrenos, a
 * evolução das cidades e a receita de publicidade, e guarda um retrato
 * (snapshot) periódico. A API serve esses números ao jogo para validar o
 * crescimento da Blue Coin com dados reais — não com números inventados no
 * browser.
 *
 * Endpoints montados em server.ts:
 *   GET /api/economy/overview   → KPIs + histórico + mercado
 *   GET /api/economy/history    → série temporal (24h/7d/30d)
 *   GET /api/economy/ads        → receita e desempenho publicitário
 *   GET /api/economy/health     → estado do observatório
 */
import { getDb, cityEvolution, worldStats } from './worldStore';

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

let schemaReady = false;

function ensureSchema() {
  if (schemaReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS economy_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      supply_bc REAL NOT NULL,
      wallets INTEGER NOT NULL,
      avg_wallet REAL NOT NULL,
      gini REAL NOT NULL,
      plots_owned INTEGER NOT NULL,
      plots_total INTEGER NOT NULL,
      land_volume_bc REAL NOT NULL,
      land_tx INTEGER NOT NULL,
      gdp REAL NOT NULL,
      treasury REAL NOT NULL,
      population INTEGER NOT NULL,
      ad_revenue_usd REAL NOT NULL DEFAULT 0,
      ad_impressions INTEGER NOT NULL DEFAULT 0,
      ad_clicks INTEGER NOT NULL DEFAULT 0,
      active_players INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_economy_snapshots_ts ON economy_snapshots(ts DESC);

    CREATE TABLE IF NOT EXISTS ad_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      placement TEXT NOT NULL,
      campaign_id TEXT,
      kind TEXT NOT NULL,
      revenue_usd REAL NOT NULL DEFAULT 0,
      actor_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ad_events_created ON ad_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ad_events_placement ON ad_events(placement, created_at DESC);
  `);
  schemaReady = true;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Coeficiente de Gini — mede a concentração de Blue Coins nas carteiras. */
function gini(values: number[]): number {
  const clean = values.map((v) => Math.max(0, num(v))).filter((v) => Number.isFinite(v));
  const n = clean.length;
  if (n <= 1) return 0;
  clean.sort((a, b) => a - b);
  const total = clean.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let weighted = 0;
  for (let i = 0; i < n; i++) weighted += (i + 1) * clean[i];
  return Math.max(0, Math.min(1, (2 * weighted) / (n * total) - (n + 1) / n));
}

/** Lê o estado económico atual diretamente da base de dados. */
export function liveEconomy(activePlayers = 0): EconomySnapshot {
  ensureSchema();
  const db = getDb();
  const walletRow = db
    .prepare('SELECT COUNT(*) AS n, COALESCE(SUM(blue_coins), 0) AS supply, COALESCE(AVG(blue_coins), 0) AS avg FROM wallets')
    .get() as any;
  const walletValues = (db.prepare('SELECT blue_coins FROM wallets ORDER BY blue_coins').all() as any[]).map(
    (r) => num(r.blue_coins)
  );
  const plotRow = db
    .prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN owner_id IS NOT NULL THEN 1 ELSE 0 END) AS owned FROM plots")
    .get() as any;
  const landRow = db
    .prepare('SELECT COUNT(*) AS n, COALESCE(SUM(price), 0) AS volume FROM land_transactions')
    .get() as any;
  const evolution = cityEvolution();
  const gdp = evolution.reduce((sum, city) => sum + city.gdp, 0);
  const treasury = evolution.reduce((sum, city) => sum + city.treasury, 0);
  const population = evolution.reduce((sum, city) => sum + city.population, 0);
  const ads = adStats();

  return {
    ts: Date.now(),
    supplyBC: Math.round(num(walletRow?.supply)),
    wallets: Math.round(num(walletRow?.n)),
    avgWallet: Math.round(num(walletRow?.avg)),
    gini: Number(gini(walletValues).toFixed(4)),
    plotsOwned: Math.round(num(plotRow?.owned)),
    plotsTotal: Math.round(num(plotRow?.total)),
    landVolumeBC: Math.round(num(landRow?.volume)),
    landTx: Math.round(num(landRow?.n)),
    gdp: Math.round(gdp),
    treasury: Math.round(treasury),
    population: Math.round(population),
    adRevenueUSD: Number(ads.revenueUSD.toFixed(4)),
    adImpressions: ads.impressions,
    adClicks: ads.clicks,
    activePlayers: Math.max(0, Math.round(activePlayers)),
  };
}

function rowToSnapshot(row: any): EconomySnapshot {
  return {
    ts: num(row.ts),
    supplyBC: num(row.supply_bc),
    wallets: num(row.wallets),
    avgWallet: num(row.avg_wallet),
    gini: num(row.gini),
    plotsOwned: num(row.plots_owned),
    plotsTotal: num(row.plots_total),
    landVolumeBC: num(row.land_volume_bc),
    landTx: num(row.land_tx),
    gdp: num(row.gdp),
    treasury: num(row.treasury),
    population: num(row.population),
    adRevenueUSD: num(row.ad_revenue_usd),
    adImpressions: num(row.ad_impressions),
    adClicks: num(row.ad_clicks),
    activePlayers: num(row.active_players),
  };
}

/** Guarda um retrato. Evita gravar mais de uma vez por minuto salvo force. */
export function recordEconomySnapshot(activePlayers = 0, force = false): EconomySnapshot {
  ensureSchema();
  const db = getDb();
  const last = db.prepare('SELECT ts FROM economy_snapshots ORDER BY ts DESC LIMIT 1').get() as any;
  if (!force && last && Date.now() - num(last.ts) < 55_000) {
    return liveEconomy(activePlayers);
  }
  const snap = liveEconomy(activePlayers);
  db.prepare(`
    INSERT INTO economy_snapshots
      (ts, supply_bc, wallets, avg_wallet, gini, plots_owned, plots_total,
       land_volume_bc, land_tx, gdp, treasury, population,
       ad_revenue_usd, ad_impressions, ad_clicks, active_players)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    snap.ts,
    snap.supplyBC,
    snap.wallets,
    snap.avgWallet,
    snap.gini,
    snap.plotsOwned,
    snap.plotsTotal,
    snap.landVolumeBC,
    snap.landTx,
    snap.gdp,
    snap.treasury,
    snap.population,
    snap.adRevenueUSD,
    snap.adImpressions,
    snap.adClicks,
    snap.activePlayers
  );
  return snap;
}

/** Série temporal para os gráficos. Reconstruída com dados reais. */
export function economyHistory(days = 7): EconomySnapshot[] {
  ensureSchema();
  const db = getDb();
  const span = Math.max(1, Math.min(90, Math.round(days)));
  const since = Date.now() - span * 24 * 60 * 60 * 1000;
  const rows = db
    .prepare('SELECT * FROM economy_snapshots WHERE ts >= ? ORDER BY ts ASC LIMIT 3000')
    .all(since) as any[];

  if (rows.length >= 3) return rows.map(rowToSnapshot);

  // Ainda não há snapshots suficientes: reconstrói a atividade diária a partir
  // do histórico real de terrenos e completa a oferta atual.
  const current = liveEconomy();
  const txRows = db
    .prepare('SELECT created_at, price FROM land_transactions WHERE created_at >= ? ORDER BY created_at ASC')
    .all(new Date(since).toISOString()) as any[];
  const buckets = new Map<string, { volume: number; count: number }>();
  for (const row of txRows) {
    const key = String(row.created_at).slice(0, 10);
    const bucket = buckets.get(key) || { volume: 0, count: 0 };
    bucket.volume += num(row.price);
    bucket.count += 1;
    buckets.set(key, bucket);
  }
  const points: EconomySnapshot[] = [];
  let cumulative = 0;
  let cumulativeTx = 0;
  for (let i = span - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const bucket = buckets.get(key) || { volume: 0, count: 0 };
    cumulative += bucket.volume;
    cumulativeTx += bucket.count;
    points.push({
      ...current,
      ts: d.getTime(),
      supplyBC: current.supplyBC,
      landVolumeBC: Math.round(cumulative),
      landTx: cumulativeTx,
      adRevenueUSD: current.adRevenueUSD,
    });
  }
  if (!points.length) points.push(current);
  return points;
}

/** Regista uma impressão ou clique de anúncio externo. */
export function recordAdEvent(params: {
  placement: string;
  campaignId?: string | null;
  kind: 'impression' | 'click';
  revenueUSD?: number;
  actorId?: string | null;
}) {
  ensureSchema();
  const db = getDb();
  const placement = String(params.placement || 'unknown').slice(0, 80);
  const kind = params.kind === 'click' ? 'click' : 'impression';
  const revenue = Math.max(0, Number(params.revenueUSD) || 0);
  db.prepare(
    'INSERT INTO ad_events (placement, campaign_id, kind, revenue_usd, actor_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    placement,
    params.campaignId ? String(params.campaignId).slice(0, 80) : null,
    kind,
    revenue,
    params.actorId ? String(params.actorId).slice(0, 120) : null,
    new Date().toISOString()
  );
}

export function adStats(): AdStats {
  ensureSchema();
  const db = getDb();
  const totals = db
    .prepare(`
      SELECT
        SUM(CASE WHEN kind = 'impression' THEN 1 ELSE 0 END) AS impressions,
        SUM(CASE WHEN kind = 'click' THEN 1 ELSE 0 END) AS clicks,
        COALESCE(SUM(revenue_usd), 0) AS revenue
      FROM ad_events
    `)
    .get() as any;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const today = db
    .prepare(`
      SELECT
        SUM(CASE WHEN kind = 'impression' THEN 1 ELSE 0 END) AS impressions,
        SUM(CASE WHEN kind = 'click' THEN 1 ELSE 0 END) AS clicks,
        COALESCE(SUM(revenue_usd), 0) AS revenue
      FROM ad_events WHERE created_at >= ?
    `)
    .get(todayStart.toISOString()) as any;
  const byPlacement = (db
    .prepare(`
      SELECT placement,
        SUM(CASE WHEN kind = 'impression' THEN 1 ELSE 0 END) AS impressions,
        SUM(CASE WHEN kind = 'click' THEN 1 ELSE 0 END) AS clicks,
        COALESCE(SUM(revenue_usd), 0) AS revenue
      FROM ad_events GROUP BY placement ORDER BY revenue DESC LIMIT 20
    `)
    .all() as any[]).map((row) => ({
    placement: String(row.placement || 'unknown'),
    impressions: num(row.impressions),
    clicks: num(row.clicks),
    revenueUSD: Number(num(row.revenue).toFixed(4)),
  }));

  const impressions = Math.round(num(totals?.impressions));
  const clicks = Math.round(num(totals?.clicks));
  const revenueUSD = num(totals?.revenue);
  return {
    impressions,
    clicks,
    ctr: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
    revenueUSD: Number(revenueUSD.toFixed(4)),
    ecpmUSD: impressions > 0 ? Number(((revenueUSD / impressions) * 1000).toFixed(4)) : 0,
    today: {
      impressions: Math.round(num(today?.impressions)),
      clicks: Math.round(num(today?.clicks)),
      revenueUSD: Number(num(today?.revenue).toFixed(4)),
    },
    byPlacement,
  };
}

/** Preço oficial da Blue Coin em MT (10 BC por 1 MT, com 5% de taxa). */
const BC_PER_MT = 10;
const EXCHANGE_FEE = 0.05;

export function economyOverview(activePlayers = 0) {
  ensureSchema();
  const current = recordEconomySnapshot(activePlayers);
  const db = getDb();
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const previous = db
    .prepare('SELECT * FROM economy_snapshots WHERE ts <= ? ORDER BY ts DESC LIMIT 1')
    .get(dayAgo) as any;
  const history = economyHistory(7);
  const ads = adStats();
  const stats = worldStats();

  const netBCPerMT = BC_PER_MT * (1 - EXCHANGE_FEE);
  const marketCapMT = current.supplyBC / netBCPerMT;
  const inflation24h =
    previous && num(previous.supply_bc) > 0
      ? ((current.supplyBC - num(previous.supply_bc)) / num(previous.supply_bc)) * 100
      : 0;
  const velocity = current.supplyBC > 0 ? current.landVolumeBC / current.supplyBC : 0;
  const topWallets = (db
    .prepare('SELECT citizen_id, blue_coins FROM wallets ORDER BY blue_coins DESC LIMIT 8')
    .all() as any[]).map((row) => ({
    citizenId: String(row.citizen_id || 'cidadão').slice(0, 24),
    blueCoins: Math.round(num(row.blue_coins)),
  }));

  return {
    ok: true,
    engine: 'blue-world-economy-v1',
    current,
    market: {
      bcPerMT: BC_PER_MT,
      netBCPerMT: Number(netBCPerMT.toFixed(2)),
      feePct: EXCHANGE_FEE * 100,
      marketCapMT: Math.round(marketCapMT),
      inflation24h: Number(inflation24h.toFixed(3)),
      velocity: Number(velocity.toFixed(3)),
      landLiquidity: current.plotsTotal > 0 ? Number(((current.plotsOwned / current.plotsTotal) * 100).toFixed(2)) : 0,
      adEcpmUSD: ads.ecpmUSD,
      adRevenueUSD: ads.revenueUSD,
    },
    history,
    topWallets,
    ads,
    storage: stats,
    updatedAt: new Date().toISOString(),
  };
}
