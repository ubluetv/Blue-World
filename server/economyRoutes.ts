/**
 * economyRoutes — API pública do observatório económico.
 *
 *   GET  /api/economy/overview      → KPIs, mercado, histórico e top carteiras
 *   GET  /api/economy/history?days= → série temporal para os gráficos
 *   GET  /api/economy/ads           → desempenho publicitário
 *   GET  /api/economy/ads/config    → AdSense + configuração de receita
 *   POST /api/economy/ads/event     → impressão/clique (receita calculada no servidor)
 *   GET  /api/economy/health        → estado do observatório
 *
 * A receita de anúncios nunca é enviada pelo cliente: o servidor calcula-a a
 * partir de AD_ECPM_USD / AD_CPC_USD, para que os números não possam ser inflados.
 */
import type { Express, Request } from 'express';
import {
  adStats,
  economyHistory,
  economyOverview,
  recordAdEvent,
  recordEconomySnapshot,
} from './economy';
import { userFromRequest } from './auth';
import { paymentConfig } from './payments';

const ADSENSE_CLIENT = process.env.ADSENSE_CLIENT || '';
const ADSENSE_SLOTS: Record<string, string> = {
  'hud-banner': process.env.ADSENSE_SLOT_HUD || '',
  'menu-banner': process.env.ADSENSE_SLOT_MENU || '',
  'economy-banner': process.env.ADSENSE_SLOT_ECONOMY || '',
  'auth-banner': process.env.ADSENSE_SLOT_AUTH || '',
};
const AD_ECPM_USD = Math.max(0, Number(process.env.AD_ECPM_USD) || 0);
const AD_CPC_USD = Math.max(0, Number(process.env.AD_CPC_USD) || 0);
const AD_HOUSE_CPM_BC = Math.max(0, Number(process.env.AD_HOUSE_CPM_BC) || 0);

/** Dedupe simples para impedir que um cliente infle impressões. */
const recentEvents = new Map<string, number>();
const IMPRESSION_COOLDOWN_MS = 30_000;
const CLICK_COOLDOWN_MS = 4_000;

function clientKey(req: Request, actorId: string) {
  return actorId || req.ip || req.socket.remoteAddress || 'anon';
}

function shouldRecord(key: string, kind: 'impression' | 'click'): boolean {
  const now = Date.now();
  const cooldown = kind === 'click' ? CLICK_COOLDOWN_MS : IMPRESSION_COOLDOWN_MS;
  const last = recentEvents.get(key) || 0;
  if (now - last < cooldown) return false;
  recentEvents.set(key, now);
  if (recentEvents.size > 5000) {
    const cutoff = now - 10 * 60 * 1000;
    for (const [k, ts] of recentEvents) if (ts < cutoff) recentEvents.delete(k);
  }
  return true;
}

export function registerEconomyRoutes(app: Express, getActivePlayers: () => number) {
  app.get('/api/economy/overview', (_req, res) => {
    try {
      res.json(economyOverview(getActivePlayers()));
    } catch (err: any) {
      console.error('[economy] overview falhou:', err?.message);
      res.status(500).json({ error: 'Não foi possível ler a economia.' });
    }
  });

  app.get('/api/economy/history', (req, res) => {
    try {
      const days = Math.max(1, Math.min(90, Number(req.query.days) || 7));
      res.json({ ok: true, days, history: economyHistory(days) });
    } catch (err: any) {
      res.status(500).json({ error: 'Não foi possível ler o histórico.' });
    }
  });

  app.get('/api/economy/ads', (_req, res) => {
    try {
      res.json({
        ok: true,
        stats: adStats(),
        config: {
          adsense: {
            enabled: Boolean(ADSENSE_CLIENT),
            client: ADSENSE_CLIENT,
            slots: ADSENSE_SLOTS,
          },
          revenue: {
            ecpmUSD: AD_ECPM_USD,
            cpcUSD: AD_CPC_USD,
            houseCpmBC: AD_HOUSE_CPM_BC,
          },
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Não foi possível ler os anúncios.' });
    }
  });

  app.get('/api/economy/ads/config', (_req, res) => {
    res.json({
      ok: true,
      adsense: {
        enabled: Boolean(ADSENSE_CLIENT),
        client: ADSENSE_CLIENT,
        slots: ADSENSE_SLOTS,
      },
      revenue: {
        ecpmUSD: AD_ECPM_USD,
        cpcUSD: AD_CPC_USD,
        houseCpmBC: AD_HOUSE_CPM_BC,
      },
    });
  });

  app.post('/api/economy/ads/event', (req, res) => {
    try {
      const placement = String(req.body?.placement || '').trim().slice(0, 80);
      const campaignId = req.body?.campaignId ? String(req.body.campaignId).slice(0, 80) : null;
      const kind = req.body?.kind === 'click' ? 'click' : 'impression';
      if (!placement) return res.status(400).json({ error: 'placement em falta.' });

      const user = userFromRequest(req);
      const actorId = user?.id || '';
      if (!shouldRecord(`${clientKey(req, actorId)}|${placement}|${kind}`, kind)) {
        return res.json({ ok: true, deduped: true });
      }

      const revenueUSD = kind === 'click' ? AD_CPC_USD : AD_ECPM_USD / 1000;
      recordAdEvent({ placement, campaignId, kind, revenueUSD, actorId: actorId || null });

      // House ads pagos em BC: regista também a receita interna em BC.
      const houseRevenueBC = AD_HOUSE_CPM_BC > 0 ? AD_HOUSE_CPM_BC / 1000 : 0;
      res.json({
        ok: true,
        kind,
        placement,
        revenueUSD: Number(revenueUSD.toFixed(6)),
        houseRevenueBC: Number(houseRevenueBC.toFixed(4)),
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Não foi possível registar o evento.' });
    }
  });

  app.get('/api/economy/health', (_req, res) => {
    let snapshot: any = null;
    try {
      snapshot = recordEconomySnapshot(getActivePlayers());
    } catch {}
    res.json({
      status: 'ok',
      engine: 'blue-world-economy-v1',
      ads: {
        adsense: Boolean(ADSENSE_CLIENT),
        ecpmUSD: AD_ECPM_USD,
        cpcUSD: AD_CPC_USD,
      },
      payments: paymentConfig,
      snapshot,
      time: new Date().toISOString(),
    });
  });

  console.log(
    `[economy] Observatório ativo | AdSense: ${ADSENSE_CLIENT ? 'configurado' : 'house ads'} | eCPM: ${AD_ECPM_USD} USD`
  );
}
