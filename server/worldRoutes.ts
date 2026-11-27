/**
 * worldRoutes — API do mundo persistente (Engine v2).
 *
 *  GET  /api/world/state          → dimensões, evolução, eventos e (com token) os meus terrenos
 *  GET  /api/world/plots          → todos os terrenos (opcional ?cityId=)
 *  GET  /api/world/evolution      → população/PIB/tesouro por cidade
 *  GET  /api/world/events         → memória do mundo (últimos eventos)
 *  GET  /api/world/me             → carteira + terrenos do cidadão autenticado
 *  POST /api/world/land/buy       → compra atómica de terreno
 *  POST /api/world/land/build     → construção atómica no próprio terreno
 *  GET  /api/world/health         → métricas do data center
 */
import type { Express, Request, Response } from 'express';
import { requireAuth, userFromRequest, updateUserGame } from './auth';
import {
  buyLand,
  buildOnPlot,
  cityEvolution,
  ensureWallet,
  getWallet,
  grantRewardLand,
  listDimensions,
  recordEvent,
  listPlots,
  ownedPlots,
  recentEvents,
  syncWallet,
  tickEvolution,
  worldStats,
  WORLD_DIMENSIONS,
  type WorldWallet,
} from './worldStore';
import type { BuildingType } from '../src/types/game';

function userGame(req: Request) {
  const user = (req as any).bwUser as any;
  return {
    user,
    blueCoins: Number(user?.game?.blueCoins) || 0,
    reputation: Number(user?.game?.reputation) || 0,
  };
}

function walletFor(req: Request): { userId: string; citizenId: string; wallet: WorldWallet } | null {
  const { user, blueCoins, reputation } = userGame(req);
  if (!user) return null;
  const wallet = ensureWallet(user.id, user.citizenId, blueCoins, reputation);
  return { userId: user.id, citizenId: user.citizenId, wallet };
}

function persistWallet(userId: string, wallet: WorldWallet) {
  updateUserGame(userId, {
    blueCoins: Math.round(wallet.blueCoins),
    reputation: Math.round(wallet.reputation),
  });
}

export function registerWorldRoutes(app: Express) {
  // Aquece a base de dados e a evolução no arranque.
  try {
    tickEvolution();
  } catch (err) {
    console.warn('[world] arranque:', (err as Error)?.message);
  }

  app.get('/api/world/state', (req, res) => {
    const evolution = tickEvolution();
    const authUser = userFromRequest(req);
    let me: any = null;
    if (authUser) {
      const wallet = ensureWallet(
        authUser.id,
        authUser.citizenId,
        Number(authUser.game?.blueCoins) || 0,
        Number(authUser.game?.reputation) || 0
      );
      me = {
        citizenId: authUser.citizenId,
        name: authUser.name,
        wallet,
        plots: ownedPlots(authUser.id),
      };
    }
    res.json({
      engine: 'blue-world-engine-v2',
      dimensions: listDimensions(),
      evolution,
      me,
      events: recentEvents(20),
      stats: worldStats(),
    });
  });

  app.get('/api/world/plots', (req, res) => {
    const cityId = typeof req.query.cityId === 'string' ? req.query.cityId : undefined;
    res.json({ plots: listPlots(cityId) });
  });

  app.get('/api/world/evolution', (_req, res) => {
    res.json({ evolution: tickEvolution() });
  });

  app.get('/api/world/events', (req, res) => {
    const limit = Number(req.query.limit) || 30;
    const cityId = typeof req.query.cityId === 'string' ? req.query.cityId : undefined;
    res.json({ events: recentEvents(limit, cityId) });
  });

  app.get('/api/world/me', requireAuth, (req, res) => {
    const ctx = walletFor(req);
    if (!ctx) return res.status(401).json({ error: 'Sessão inválida.' });
    const user = (req as any).bwUser as any;
    res.json({
      citizenId: ctx.citizenId,
      name: user.name,
      wallet: ctx.wallet,
      plots: ownedPlots(ctx.userId),
      dimensions: listDimensions(),
      evolution: cityEvolution(),
      events: recentEvents(30),
    });
  });

  app.post('/api/world/land/buy', requireAuth, (req, res) => {
    const plotId = String(req.body?.plotId || '');
    if (!plotId) return res.status(400).json({ error: 'plotId em falta.' });
    const { user, blueCoins, reputation } = userGame(req);
    if (!user) return res.status(401).json({ error: 'Sessão inválida.' });

    const result = buyLand({
      userId: user.id,
      citizenId: user.citizenId,
      plotId,
      blueCoins,
      reputation,
    });
    if (!result.ok) {
      const status = result.error === 'not_found' ? 404 : result.error === 'plot_taken' ? 409 : 402;
      return res.status(status).json({ error: result.message, code: result.error });
    }
    persistWallet(user.id, result.wallet);
    res.json({
      ok: true,
      plot: result.plot,
      wallet: result.wallet,
      transactionId: result.transactionId,
    });
  });

  app.post('/api/world/land/build', requireAuth, (req, res) => {
    const plotId = String(req.body?.plotId || '');
    const type = String(req.body?.type || '') as BuildingType;
    const name = String(req.body?.name || '').slice(0, 60);
    if (!plotId || !type) return res.status(400).json({ error: 'plotId e type são obrigatórios.' });
    const { user } = userGame(req);
    if (!user) return res.status(401).json({ error: 'Sessão inválida.' });

    const result = buildOnPlot({ userId: user.id, plotId, type, name });
    if (!result.ok) {
      const status =
        result.error === 'not_found' ? 404 : result.error === 'not_owner' ? 403 : result.error === 'invalid_type' ? 400 : 402;
      return res.status(status).json({ error: result.message, code: result.error });
    }
    persistWallet(user.id, result.wallet);
    res.json({ ok: true, plot: result.plot, wallet: result.wallet, building: result.building });
  });

  app.post('/api/world/race/reward', requireAuth, (req, res) => {
    const user = (req as any).bwUser as any;
    const position = Math.max(1, Math.min(8, Math.round(Number(req.body?.position) || 1)));
    const trackId = String(req.body?.trackId || 'blue-circuit').slice(0, 60);
    const prizeBC = Math.max(0, Math.min(50000, Math.round(Number(req.body?.prizeBC) || 0)));
    const paid = Math.max(0, Math.round(prizeBC / position));
    const ctx = walletFor(req);
    if (!ctx) return res.status(401).json({ error: 'Sessão inválida.' });
    const now = new Date().toISOString();
    const wallet = syncWallet(user.id, user.citizenId, ctx.wallet.blueCoins + paid, ctx.wallet.reputation + 2);
    persistWallet(user.id, wallet);
    recordEvent('race_reward', 'blue-city', user.id, { trackId, position, paid });
    res.json({ ok: true, paid, trackId, position, wallet });
  });

  app.post('/api/world/mission/reward-land', requireAuth, (req, res) => {
    const user = (req as any).bwUser as any;
    const missionId = String(req.body?.missionId || '').slice(0, 60);
    if (!missionId) return res.status(400).json({ error: 'missionId em falta.' });
    const plot = grantRewardLand({
      userId: user.id,
      citizenId: user.citizenId,
      cityId: typeof req.body?.cityId === 'string' ? req.body.cityId : undefined,
      reason: missionId,
    });
    if (!plot) return res.json({ ok: false, message: 'Não há terrenos livres para atribuir.' });
    res.json({ ok: true, plot });
  });

  app.get('/api/world/health', (_req, res) => {
    res.json({
      status: 'ok',
      engine: 'blue-world-engine-v2',
      storage: worldStats(),
      dimensions: WORLD_DIMENSIONS.length,
      time: new Date().toISOString(),
    });
  });

  // Sincroniza a carteira sempre que a conta é gravada pelo cliente.
  app.post('/api/world/wallet/sync', requireAuth, (req, res) => {
    const user = (req as any).bwUser as any;
    const blueCoins = Number(req.body?.blueCoins);
    const reputation = Number(req.body?.reputation);
    if (!Number.isFinite(blueCoins) || !Number.isFinite(reputation)) {
      return res.status(400).json({ error: 'blueCoins e reputation são obrigatórios.' });
    }
    const wallet = syncWallet(user.id, user.citizenId, blueCoins, reputation);
    persistWallet(user.id, wallet);
    res.json({ ok: true, wallet });
  });

  console.log('[world] Engine v2 pronta — SQLite WAL, terrenos persistentes e dimensões.');
}

export { getWallet };
