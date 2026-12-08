/**
 * worldStore — o coração persistente do Blue World (Engine v2).
 *
 * Em vez de guardar a economia e os terrenos apenas na memória do browser,
 * o mundo passa a viver numa base de dados SQLite transacional (node:sqlite):
 *
 *  • plots          → todos os terrenos e edifícios de todas as cidades
 *  • wallets        → carteira autoritativa por conta (BC + reputação)
 *  • land_tx        → histórico de compras (memória económica)
 *  • city_evolution → população/PIB/tesouro que evoluem com o tempo
 *  • dimensions     → mundos/dimensões e shards (multidimensional)
 *  • world_events   → registo de tudo o que acontece no mundo (memória)
 *
 * Tudo o que mexe em dinheiro ou propriedade usa transações atómicas
 * (BEGIN IMMEDIATE / COMMIT / ROLLBACK), para que dois jogadores nunca
 * consigam comprar o mesmo terreno e para que um crash não corrompa o mundo.
 */
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_CITIES } from '../src/data/initialData';
import type { Building, BuildingType, City } from '../src/types/game';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'world.db');

export const WORLD_DIMENSIONS = [
  {
    id: 'overworld',
    name: 'Mundo Aberto',
    kind: 'open',
    shard: 'shard-0',
    capacity: 5000,
    description: 'O arquipélago completo: estradas, cidades, mar e voo livre.',
  },
  {
    id: 'interiors',
    name: 'Interiores',
    kind: 'instanced',
    shard: 'shard-0',
    capacity: 800,
    description: 'Cada casa, loja e igreja é uma instância privada e persistente.',
  },
  {
    id: 'events',
    name: 'Eventos & Arenas',
    kind: 'instance',
    shard: 'shard-1',
    capacity: 400,
    description: 'Instâncias temporárias para concertos, feiras e competições.',
  },
  {
    id: 'skies',
    name: 'Céu & Voo',
    kind: 'open',
    shard: 'shard-0',
    capacity: 200,
    description: 'A dimensão aérea, sem limite de altitude, para voos e vistas.',
  },
] as const;

export type WorldDimension = (typeof WORLD_DIMENSIONS)[number];

export type WorldWallet = {
  userId: string;
  citizenId: string;
  blueCoins: number;
  reputation: number;
  updatedAt: string;
};

export type WorldPlot = {
  id: string;
  cityId: string;
  name: string;
  gridX: number | null;
  gridY: number | null;
  district: string | null;
  size: string | null;
  price: number;
  ownerId: string | null;
  ownerKind: 'none' | 'player' | 'city' | 'npc';
  building: Building | null;
  version: number;
  updatedAt: string;
};

export type WorldCityEvolution = {
  cityId: string;
  stage: number;
  population: number;
  gdp: number;
  treasury: number;
  updatedAt: string;
};

export type WorldEvent = {
  id: number;
  kind: string;
  cityId: string | null;
  actorId: string | null;
  payload: Record<string, unknown> | null;
  createdAt: string;
};

export type BuyLandResult =
  | { ok: true; plot: WorldPlot; wallet: WorldWallet; transactionId: number }
  | { ok: false; error: 'not_found' | 'plot_taken' | 'insufficient_funds' | 'unavailable'; message: string };

export type BuildResult =
  | { ok: true; plot: WorldPlot; wallet: WorldWallet; building: Building }
  | { ok: false; error: 'not_found' | 'not_owner' | 'insufficient_funds' | 'invalid_type' | 'unavailable'; message: string };

/** Custos de construção — a autoridade final é o servidor. */
export const CONSTRUCTION_COSTS: Record<BuildingType, number> = {
  restaurant: 35000,
  market: 42000,
  factory: 65000,
  bank: 85000,
  hotel: 75000,
  residence: 48000,
  farm: 32000,
  nightclub: 55000,
  hospital: 90000,
  arena: 110000,
  church: 120000,
};

const INTERIOR_TYPE: Record<BuildingType, Building['interiorType']> = {
  market: 'market',
  restaurant: 'restaurant',
  factory: 'factory',
  bank: 'bank',
  hotel: 'hotel',
  residence: 'default',
  farm: 'default',
  nightclub: 'restaurant',
  hospital: 'default',
  arena: 'default',
  church: 'church',
};

let db: DatabaseSync | null = null;
let seeded = false;

function nowIso() {
  return new Date().toISOString();
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function open(): DatabaseSync {
  if (db) return db;
  ensureDir();
  db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dimensions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      shard TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 0,
      description TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wallets (
      user_id TEXT PRIMARY KEY,
      citizen_id TEXT,
      blue_coins REAL NOT NULL DEFAULT 0,
      reputation REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plots (
      id TEXT PRIMARY KEY,
      city_id TEXT NOT NULL,
      name TEXT NOT NULL,
      grid_x INTEGER,
      grid_y INTEGER,
      district TEXT,
      size TEXT,
      price REAL NOT NULL DEFAULT 0,
      owner_id TEXT,
      owner_kind TEXT NOT NULL DEFAULT 'none',
      building_json TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_plots_city ON plots(city_id);
    CREATE INDEX IF NOT EXISTS idx_plots_owner ON plots(owner_id);

    CREATE TABLE IF NOT EXISTS land_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plot_id TEXT NOT NULL,
      city_id TEXT NOT NULL,
      buyer_id TEXT NOT NULL,
      price REAL NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_land_tx_buyer ON land_transactions(buyer_id, id DESC);

    CREATE TABLE IF NOT EXISTS city_evolution (
      city_id TEXT PRIMARY KEY,
      stage INTEGER NOT NULL DEFAULT 1,
      population INTEGER NOT NULL DEFAULT 0,
      gdp REAL NOT NULL DEFAULT 0,
      treasury REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      city_id TEXT,
      actor_id TEXT,
      payload TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_world_events_city ON world_events(city_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_world_events_kind ON world_events(kind, id DESC);
  `);
  seed();
  return db;
}

function seed() {
  if (!db || seeded) return;
  seeded = true;
  const version = db.prepare('SELECT value FROM meta WHERE key = ?').get('seed_version') as
    | { value: string }
    | undefined;
  if (version?.value === '2') return;

  const now = nowIso();
  const insertDimension = db.prepare(`
    INSERT INTO dimensions (id, name, kind, shard, capacity, description, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      kind = excluded.kind,
      shard = excluded.shard,
      capacity = excluded.capacity,
      description = excluded.description,
      updated_at = excluded.updated_at
  `);
  for (const dimension of WORLD_DIMENSIONS) {
    insertDimension.run(
      dimension.id,
      dimension.name,
      dimension.kind,
      dimension.shard,
      dimension.capacity,
      dimension.description,
      now
    );
  }

  // Terrenos e edifícios iniciais de todas as cidades.
  const insertPlot = db.prepare(`
    INSERT INTO plots (id, city_id, name, grid_x, grid_y, district, size, price, owner_id, owner_kind, building_json, version, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 1, ?)
    ON CONFLICT(id) DO NOTHING
  `);
  const insertEvolution = db.prepare(`
    INSERT INTO city_evolution (city_id, stage, population, gdp, treasury, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(city_id) DO NOTHING
  `);

  for (const city of INITIAL_CITIES as City[]) {
    for (const plot of city.plots) {
      const ownerKind =
        plot.owner === 'player' ? 'player' : plot.owner === 'city' ? 'city' : plot.owner ? 'npc' : 'none';
      insertPlot.run(
        plot.id,
        city.id,
        plot.name,
        plot.gridX ?? null,
        plot.gridY ?? null,
        plot.district ?? null,
        plot.size ?? null,
        plot.price ?? 0,
        ownerKind,
        plot.building ? JSON.stringify(plot.building) : null,
        now
      );
    }
    insertEvolution.run(
      city.id,
      1,
      city.population || 0,
      city.gdp || 0,
      city.treasury || 0,
      now
    );
  }

  db.prepare(`
    INSERT INTO meta (key, value) VALUES ('seed_version', '2')
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run();

  recordEvent('world_seeded', null, null, {
    cities: INITIAL_CITIES.length,
    plots: (INITIAL_CITIES as City[]).reduce((sum, city) => sum + city.plots.length, 0),
  });
}

function rowToPlot(row: any): WorldPlot {
  let building: Building | null = null;
  if (row.building_json) {
    try {
      building = JSON.parse(row.building_json);
    } catch {
      building = null;
    }
  }
  return {
    id: row.id,
    cityId: row.city_id,
    name: row.name,
    gridX: row.grid_x ?? null,
    gridY: row.grid_y ?? null,
    district: row.district ?? null,
    size: row.size ?? null,
    price: Number(row.price) || 0,
    ownerId: row.owner_id ?? null,
    ownerKind: (row.owner_kind || 'none') as WorldPlot['ownerKind'],
    building,
    version: Number(row.version) || 1,
    updatedAt: row.updated_at,
  };
}

function rowToWallet(row: any): WorldWallet {
  return {
    userId: row.user_id,
    citizenId: row.citizen_id || '',
    blueCoins: Number(row.blue_coins) || 0,
    reputation: Number(row.reputation) || 0,
    updatedAt: row.updated_at,
  };
}

function rowToEvent(row: any): WorldEvent {
  let payload: Record<string, unknown> | null = null;
  if (row.payload) {
    try {
      payload = JSON.parse(row.payload);
    } catch {
      payload = null;
    }
  }
  return {
    id: Number(row.id),
    kind: row.kind,
    cityId: row.city_id ?? null,
    actorId: row.actor_id ?? null,
    payload,
    createdAt: row.created_at,
  };
}

/** Garante que a carteira existe, inicializando com os valores da conta. */
export function ensureWallet(userId: string, citizenId: string, blueCoins = 0, reputation = 0): WorldWallet {
  const database = open();
  const existing = database.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
  if (existing) {
    if (citizenId && existing.citizen_id !== citizenId) {
      database.prepare('UPDATE wallets SET citizen_id = ?, updated_at = ? WHERE user_id = ?').run(citizenId, nowIso(), userId);
    }
    return rowToWallet(existing);
  }
  const now = nowIso();
  database
    .prepare('INSERT INTO wallets (user_id, citizen_id, blue_coins, reputation, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, citizenId || null, Math.max(0, Math.round(blueCoins)), Math.max(0, Math.round(reputation)), now);
  return {
    userId,
    citizenId: citizenId || '',
    blueCoins: Math.max(0, Math.round(blueCoins)),
    reputation: Math.max(0, Math.round(reputation)),
    updatedAt: now,
  };
}

/** Sincroniza a carteira com o estado guardado na conta (login / save). */
export function syncWallet(userId: string, citizenId: string, blueCoins: number, reputation: number): WorldWallet {
  const database = open();
  const coins = Math.max(0, Math.min(1_000_000_000, Math.round(Number(blueCoins) || 0)));
  const rep = Math.max(0, Math.min(100, Math.round(Number(reputation) || 0)));
  const now = nowIso();
  database
    .prepare(`
      INSERT INTO wallets (user_id, citizen_id, blue_coins, reputation, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        citizen_id = excluded.citizen_id,
        blue_coins = excluded.blue_coins,
        reputation = excluded.reputation,
        updated_at = excluded.updated_at
    `)
    .run(userId, citizenId || null, coins, rep, now);
  return { userId, citizenId: citizenId || '', blueCoins: coins, reputation: rep, updatedAt: now };
}

export function getWallet(userId: string): WorldWallet | null {
  const row = open().prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
  return row ? rowToWallet(row) : null;
}

export function listPlots(cityId?: string): WorldPlot[] {
  const database = open();
  const rows = cityId
    ? database.prepare('SELECT * FROM plots WHERE city_id = ? ORDER BY id').all(cityId)
    : database.prepare('SELECT * FROM plots ORDER BY city_id, id').all();
  return (rows as any[]).map(rowToPlot);
}

export function ownedPlots(userId: string): WorldPlot[] {
  const rows = open()
    .prepare('SELECT * FROM plots WHERE owner_id = ? ORDER BY city_id, id')
    .all(userId) as any[];
  return rows.map(rowToPlot);
}

export function getPlot(plotId: string): WorldPlot | null {
  const row = open().prepare('SELECT * FROM plots WHERE id = ?').get(plotId) as any;
  return row ? rowToPlot(row) : null;
}

export function recordEvent(
  kind: string,
  cityId: string | null,
  actorId: string | null,
  payload: Record<string, unknown> | null
) {
  open()
    .prepare('INSERT INTO world_events (kind, city_id, actor_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, cityId, actorId, payload ? JSON.stringify(payload) : null, nowIso());
}

export function recentEvents(limit = 30, cityId?: string): WorldEvent[] {
  const database = open();
  const safeLimit = Math.max(1, Math.min(200, Math.round(limit)));
  const rows = cityId
    ? database
        .prepare('SELECT * FROM world_events WHERE city_id = ? ORDER BY id DESC LIMIT ?')
        .all(cityId, safeLimit)
    : database.prepare('SELECT * FROM world_events ORDER BY id DESC LIMIT ?').all(safeLimit);
  return (rows as any[]).map(rowToEvent);
}

export function listDimensions(): WorldDimension[] {
  const rows = open().prepare('SELECT * FROM dimensions ORDER BY id').all() as any[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    shard: row.shard,
    capacity: Number(row.capacity) || 0,
    description: row.description || '',
  })) as WorldDimension[];
}

/**
 * Compra um terreno de forma atómica.
 * O saldo vem da carteira do servidor; a conta é a única fonte de verdade.
 */
export function buyLand(params: {
  userId: string;
  citizenId: string;
  plotId: string;
  blueCoins: number;
  reputation: number;
}): BuyLandResult {
  const database = open();
  const { userId, citizenId, plotId } = params;

  database.exec('BEGIN IMMEDIATE');
  try {
    const plotRow = database.prepare('SELECT * FROM plots WHERE id = ?').get(plotId) as any;
    if (!plotRow) {
      database.exec('ROLLBACK');
      return { ok: false, error: 'not_found', message: 'Terreno não encontrado.' };
    }
    const plot = rowToPlot(plotRow);
    if (plot.ownerId || plot.ownerKind !== 'none') {
      database.exec('ROLLBACK');
      return { ok: false, error: 'plot_taken', message: 'Este terreno já tem proprietário.' };
    }

    let walletRow = database.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
    if (!walletRow) {
      database
        .prepare('INSERT INTO wallets (user_id, citizen_id, blue_coins, reputation, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(
          userId,
          citizenId || null,
          Math.max(0, Math.round(params.blueCoins)),
          Math.max(0, Math.round(params.reputation)),
          nowIso()
        );
      walletRow = database.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
    }
    const wallet = rowToWallet(walletRow);

    if (wallet.blueCoins < plot.price) {
      database.exec('ROLLBACK');
      return {
        ok: false,
        error: 'insufficient_funds',
        message: `Faltam ${Math.ceil(plot.price - wallet.blueCoins).toLocaleString('pt-PT')} BC para comprar este terreno.`,
      };
    }

    const now = nowIso();
    const nextCoins = wallet.blueCoins - plot.price;
    const nextRep = Math.min(100, wallet.reputation + 4);

    database
      .prepare(`
        UPDATE plots SET owner_id = ?, owner_kind = 'player', version = version + 1, updated_at = ?
        WHERE id = ? AND owner_id IS NULL
      `)
      .run(userId, now, plotId);
    database
      .prepare('UPDATE wallets SET blue_coins = ?, reputation = ?, updated_at = ? WHERE user_id = ?')
      .run(nextCoins, nextRep, now, userId);

    const tx = database
      .prepare(
        'INSERT INTO land_transactions (plot_id, city_id, buyer_id, price, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(plotId, plot.cityId, userId, plot.price, 'buy', now);
    const transactionId = Number(tx.lastInsertRowid) || 0;

    database
      .prepare('INSERT INTO world_events (kind, city_id, actor_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(
        'land_bought',
        plot.cityId,
        userId,
        JSON.stringify({ plotId, plotName: plot.name, price: plot.price }),
        now
      );

    const updated = rowToPlot(database.prepare('SELECT * FROM plots WHERE id = ?').get(plotId) as any);
    database.exec('COMMIT');
    return {
      ok: true,
      plot: updated,
      wallet: { ...wallet, blueCoins: nextCoins, reputation: nextRep, updatedAt: now },
      transactionId,
    };
  } catch (err) {
    try {
      database.exec('ROLLBACK');
    } catch {}
    console.error('[world] buyLand falhou:', (err as Error)?.message);
    return { ok: false, error: 'unavailable', message: 'O mundo não conseguiu concluir a compra. Tenta novamente.' };
  }
}

function newBuilding(type: BuildingType, name: string): Building {
  return {
    id: `bld-user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || 'Empreendimento Blue',
    type,
    tier: 1,
    employees: [],
    maxEmployees: 4,
    dailyRevenue: 0,
    dailyExpenses: 800,
    customerCapacity: 50,
    currentCustomers: 0,
    productName:
      type === 'restaurant'
        ? 'Pratos & Bebidas Gourmet'
        : type === 'market'
          ? 'Alimentos & Eletrônicos'
          : 'Produtos Manufaturados',
    unitPrice: type === 'restaurant' ? 65 : type === 'market' ? 38 : 150,
    stock: 100,
    maxStock: 200,
    supplierCityId: 'blue-city',
    marketingLevel: 1,
    satisfactionRating: 4.5,
    totalSold: 0,
    decorLevel: 1,
    interiorType: INTERIOR_TYPE[type] || 'default',
  };
}

/** Constrói no terreno do próprio jogador, com pagamento atómico. */
export function buildOnPlot(params: {
  userId: string;
  plotId: string;
  type: BuildingType;
  name: string;
}): BuildResult {
  const database = open();
  const { userId, plotId, type, name } = params;
  if (!(type in CONSTRUCTION_COSTS)) {
    return { ok: false, error: 'invalid_type', message: 'Tipo de edifício inválido.' };
  }
  const cost = CONSTRUCTION_COSTS[type];

  database.exec('BEGIN IMMEDIATE');
  try {
    const plotRow = database.prepare('SELECT * FROM plots WHERE id = ?').get(plotId) as any;
    if (!plotRow) {
      database.exec('ROLLBACK');
      return { ok: false, error: 'not_found', message: 'Terreno não encontrado.' };
    }
    const plot = rowToPlot(plotRow);
    if (plot.ownerId !== userId) {
      database.exec('ROLLBACK');
      return { ok: false, error: 'not_owner', message: 'Só podes construir num terreno que seja teu.' };
    }
    const walletRow = database.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
    if (!walletRow) {
      database.exec('ROLLBACK');
      return { ok: false, error: 'insufficient_funds', message: 'Carteira não encontrada.' };
    }
    const wallet = rowToWallet(walletRow);
    if (wallet.blueCoins < cost) {
      database.exec('ROLLBACK');
      return {
        ok: false,
        error: 'insufficient_funds',
        message: `Faltam ${Math.ceil(cost - wallet.blueCoins).toLocaleString('pt-PT')} BC para construir.`,
      };
    }

    const building = newBuilding(type, name);
    const now = nowIso();
    const nextCoins = wallet.blueCoins - cost;
    const nextRep = Math.min(100, wallet.reputation + 8);

    database
      .prepare('UPDATE plots SET building_json = ?, version = version + 1, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(building), now, plotId);
    database
      .prepare('UPDATE wallets SET blue_coins = ?, reputation = ?, updated_at = ? WHERE user_id = ?')
      .run(nextCoins, nextRep, now, userId);
    database
      .prepare(
        'INSERT INTO land_transactions (plot_id, city_id, buyer_id, price, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(plotId, plot.cityId, userId, cost, 'build', now);
    database
      .prepare('INSERT INTO world_events (kind, city_id, actor_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(
        'building_built',
        plot.cityId,
        userId,
        JSON.stringify({ plotId, type, name: building.name, cost }),
        now
      );

    const updated = rowToPlot(database.prepare('SELECT * FROM plots WHERE id = ?').get(plotId) as any);
    database.exec('COMMIT');
    return {
      ok: true,
      plot: updated,
      wallet: { ...wallet, blueCoins: nextCoins, reputation: nextRep, updatedAt: now },
      building,
    };
  } catch (err) {
    try {
      database.exec('ROLLBACK');
    } catch {}
    console.error('[world] buildOnPlot falhou:', (err as Error)?.message);
    return { ok: false, error: 'unavailable', message: 'A construção não pôde ser concluída. Tenta novamente.' };
  }
}

/**
 * Evolução das cidades — cresce com o tempo real, não com o browser.
 * Chamada periodicamente e a cada leitura do estado do mundo.
 */
export function tickEvolution(): WorldCityEvolution[] {
  const database = open();
  const rows = database.prepare('SELECT * FROM city_evolution').all() as any[];
  const now = Date.now();
  const out: WorldCityEvolution[] = [];

  database.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      const last = new Date(row.updated_at).getTime();
      const hours = Math.max(0, Math.min(24 * 30, (now - last) / 3_600_000));
      if (hours < 0.02) {
        out.push({
          cityId: row.city_id,
          stage: Number(row.stage) || 1,
          population: Number(row.population) || 0,
          gdp: Number(row.gdp) || 0,
          treasury: Number(row.treasury) || 0,
          updatedAt: row.updated_at,
        });
        continue;
      }
      const population = Math.min(
        5_000_000,
        Math.round(Number(row.population) * (1 + 0.00035 * hours) + 12 * hours)
      );
      const gdp = Math.min(
        5_000_000_000,
        Math.round(Number(row.gdp) * (1 + 0.00042 * hours) + 2500 * hours)
      );
      const treasury = Math.min(
        500_000_000,
        Math.round(Number(row.treasury) * (1 + 0.0002 * hours) + gdp * 0.00001 * hours)
      );
      const stage = Math.max(1, Math.min(10, 1 + Math.floor(population / 100_000)));
      const prevStage = Number(row.stage) || 1;
      const updatedAt = new Date(now).toISOString();

      database
        .prepare(
          'UPDATE city_evolution SET stage = ?, population = ?, gdp = ?, treasury = ?, updated_at = ? WHERE city_id = ?'
        )
        .run(stage, population, gdp, treasury, updatedAt, row.city_id);

      if (stage > prevStage) {
        database
          .prepare('INSERT INTO world_events (kind, city_id, actor_id, payload, created_at) VALUES (?, ?, NULL, ?, ?)')
          .run(
            'city_evolved',
            row.city_id,
            JSON.stringify({ from: prevStage, to: stage, population, gdp }),
            updatedAt
          );
      }

      out.push({
        cityId: row.city_id,
        stage,
        population,
        gdp,
        treasury,
        updatedAt,
      });
    }
    database.exec('COMMIT');
  } catch (err) {
    try {
      database.exec('ROLLBACK');
    } catch {}
    console.warn('[world] evolução falhou:', (err as Error)?.message);
  }
  return out;
}

/** Concede um terreno livre ao cidadão (recompensa de missão). */
export function grantRewardLand(params: {
  userId: string;
  citizenId: string;
  cityId?: string;
  reason: string;
}): WorldPlot | null {
  const database = open();
  const { userId, citizenId, reason } = params;

  database.exec('BEGIN IMMEDIATE');
  try {
    // Não concede dois terrenos pela mesma missão.
    const already = database
      .prepare('SELECT id FROM land_transactions WHERE buyer_id = ? AND kind = ? LIMIT 1')
      .get(userId, reason) as any;
    if (already) {
      database.exec('ROLLBACK');
      return null;
    }

    const row = database
      .prepare(`
        SELECT * FROM plots
        WHERE owner_id IS NULL AND owner_kind = 'none' AND building_json IS NULL
        ${params.cityId ? 'AND city_id = ?' : ''}
        ORDER BY price ASC LIMIT 1
      `)
      .get(...(params.cityId ? [params.cityId] : [])) as any;
    if (!row) {
      database.exec('ROLLBACK');
      return null;
    }

    const now = nowIso();
    database
      .prepare("UPDATE plots SET owner_id = ?, owner_kind = 'player', version = version + 1, updated_at = ? WHERE id = ?")
      .run(userId, now, row.id);
    database
      .prepare('INSERT INTO land_transactions (plot_id, city_id, buyer_id, price, kind, created_at) VALUES (?, ?, ?, 0, ?, ?)')
      .run(row.id, row.city_id, userId, reason, now);
    database
      .prepare('INSERT INTO world_events (kind, city_id, actor_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run('mission_land_reward', row.city_id, userId, JSON.stringify({ plotId: row.id, reason }), now);

    const updated = rowToPlot(database.prepare('SELECT * FROM plots WHERE id = ?').get(row.id) as any);
    database.exec('COMMIT');
    return updated;
  } catch (err) {
    try { database.exec('ROLLBACK'); } catch {}
    console.error('[world] grantRewardLand falhou:', (err as Error)?.message);
    return null;
  }
}

export function cityEvolution(): WorldCityEvolution[] {
  return (open().prepare('SELECT * FROM city_evolution ORDER BY city_id').all() as any[]).map((row) => ({
    cityId: row.city_id,
    stage: Number(row.stage) || 1,
    population: Number(row.population) || 0,
    gdp: Number(row.gdp) || 0,
    treasury: Number(row.treasury) || 0,
    updatedAt: row.updated_at,
  }));
}

export function worldStats() {
  const database = open();
  const count = (sql: string) => Number((database.prepare(sql).get() as any)?.n) || 0;
  let sizeBytes = 0;
  try {
    sizeBytes = fs.statSync(DB_FILE).size;
  } catch {}
  return {
    plots: count('SELECT COUNT(*) AS n FROM plots'),
    ownedPlots: count('SELECT COUNT(*) AS n FROM plots WHERE owner_id IS NOT NULL'),
    buildings: count('SELECT COUNT(*) AS n FROM plots WHERE building_json IS NOT NULL'),
    wallets: count('SELECT COUNT(*) AS n FROM wallets'),
    transactions: count('SELECT COUNT(*) AS n FROM land_transactions'),
    events: count('SELECT COUNT(*) AS n FROM world_events'),
    dimensions: count('SELECT COUNT(*) AS n FROM dimensions'),
    sizeBytes,
    engine: 'sqlite-wal',
    dbFile: DB_FILE,
  };
}

export function closeWorldStore() {
  if (db) {
    try {
      db.close();
    } catch {}
    db = null;
  }
}

/**
 * Acesso controlado à base de dados do mundo para módulos satélite
 * (economia, pagamentos, publicidade). Todos os acessos continuam a passar
 * pelo mesmo ficheiro SQLite em WAL.
 */
export function getDb(): DatabaseSync {
  return open();
}

/** Credita Blue Coins numa carteira (depósitos, prémios, receita de anúncios). */
export function creditWallet(
  userId: string,
  citizenId: string,
  amount: number,
  reputationDelta = 0
): WorldWallet {
  const database = open();
  const coins = Math.max(0, Math.round(Number(amount) || 0));
  const repDelta = Math.max(-100, Math.min(100, Math.round(Number(reputationDelta) || 0)));
  const now = nowIso();
  database
    .prepare(`
      INSERT INTO wallets (user_id, citizen_id, blue_coins, reputation, updated_at)
      VALUES (?, ?, ?, MAX(0, ?), ?)
      ON CONFLICT(user_id) DO UPDATE SET
        citizen_id = COALESCE(NULLIF(excluded.citizen_id, ''), wallets.citizen_id),
        blue_coins = wallets.blue_coins + excluded.blue_coins,
        reputation = MAX(0, MIN(100, wallets.reputation + ?)),
        updated_at = excluded.updated_at
    `)
    .run(userId, citizenId || '', coins, repDelta, now, repDelta);
  return getWallet(userId)!;
}

export type DebitWalletResult =
  | { ok: true; wallet: WorldWallet }
  | { ok: false; error: 'not_found' | 'insufficient_funds'; message: string; wallet?: WorldWallet };

/** Debita Blue Coins de forma atómica (saques, compras, orçamentos de anúncios). */
export function debitWallet(userId: string, amount: number): DebitWalletResult {
  const database = open();
  const coins = Math.max(0, Math.round(Number(amount) || 0));
  if (coins <= 0) {
    return { ok: false, error: 'insufficient_funds', message: 'Valor inválido.' };
  }

  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as any;
    if (!row) {
      database.exec('ROLLBACK');
      return { ok: false, error: 'not_found', message: 'Carteira não encontrada. Inicia sessão.' };
    }
    const wallet = rowToWallet(row);
    if (wallet.blueCoins < coins) {
      database.exec('ROLLBACK');
      return {
        ok: false,
        error: 'insufficient_funds',
        message: `Faltam ${Math.ceil(coins - wallet.blueCoins).toLocaleString('pt-PT')} BC.`,
        wallet,
      };
    }
    const now = nowIso();
    database
      .prepare('UPDATE wallets SET blue_coins = blue_coins - ?, updated_at = ? WHERE user_id = ?')
      .run(coins, now, userId);
    database.exec('COMMIT');
    return {
      ok: true,
      wallet: { ...wallet, blueCoins: wallet.blueCoins - coins, updatedAt: now },
    };
  } catch (err) {
    try {
      database.exec('ROLLBACK');
    } catch {}
    console.error('[world] debitWallet falhou:', (err as Error)?.message);
    return { ok: false, error: 'not_found', message: 'Não foi possível debitar a carteira.' };
  }
}

