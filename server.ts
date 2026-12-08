import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import client from 'prom-client';
import { registerAuthRoutes } from './server/auth';
import { registerWorldRoutes } from './server/worldRoutes';
import { WORLD_DIMENSIONS } from './server/worldStore';
import { registerSocialSockets, socialPlayerJoined } from './server/social';

// Carrega .env.local (chave Gemini, overrides locais) e depois .env (defaults)
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- Configuration ----------
const PORT = Number(process.env.PORT) || 3000;
const REGION = process.env.REGION || 'global';
const SHARD = process.env.SHARD_ID || 'shard-0';
const REDIS_URL = process.env.REDIS_URL || '';
const NODE_ENV = process.env.NODE_ENV || 'development';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// ---------- Metrics ----------
const register = new client.Registry();
client.collectDefaultMetrics({ register });
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});
const socketConnections = new client.Gauge({
  name: 'socket_connections',
  help: 'Current socket connections',
  registers: [register],
});
const worldPlayers = new client.Gauge({
  name: 'world_players_online',
  help: 'Players currently online in the world',
  registers: [register],
});

// ---------- Redis (optional, enables horizontal scaling) ----------
let pubClient: Redis | null = null;
let subClient: Redis | null = null;
let redisHealthy = false;
if (REDIS_URL) {
  try {
    pubClient = new Redis(REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
    });
    subClient = pubClient.duplicate();

    // Sem handler de 'error' o ioredis lança e derruba o processo inteiro
    const onRedisError = (label: string) => (e: any) => {
      if (redisHealthy) console.warn(`Redis ${label} error:`, e?.message);
      redisHealthy = false;
    };
    pubClient.on('error', onRedisError('pub'));
    subClient.on('error', onRedisError('sub'));

    pubClient
      .connect()
      .then(() => { redisHealthy = true; console.log('Redis pub connected.'); })
      .catch((e) => console.warn('Redis pub connect failed (single-node mode):', e?.message));
    subClient
      .connect()
      .then(() => { redisHealthy = true; console.log('Redis sub connected.'); })
      .catch((e) => console.warn('Redis sub connect failed (single-node mode):', e?.message));
    console.log('Redis adapter configured for horizontal scaling.');
  } catch (e: any) {
    console.warn('Redis init failed, running single-node:', e?.message);
    pubClient = null;
    subClient = null;
  }
}

// ---------- Express App ----------
const app = express();

// Estamos atrás de um proxy (Cloudflare Tunnel, Render, Nginx...). Sem isto,
// o express-rate-limit recusa o cabeçalho X-Forwarded-For e regista erros.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));

// Security & performance middleware
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(compression());
app.use(
  cors({
    origin: ALLOWED_ORIGINS.includes('*') ? true : ALLOWED_ORIGINS,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// Request metrics middleware
app.use((req, res, next) => {
  res.on('finish', () => {
    httpRequests.inc({ method: req.method, route: req.path, status: res.statusCode });
  });
  next();
});

// ---------- Autenticação (email + Google) ----------
registerAuthRoutes(app);
registerWorldRoutes(app);

// Chave do Gemini (lida do .env.local / .env)
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_ENABLED = GEMINI_KEY.length > 0;

// ---------- World State (in-memory shard) ----------
interface WorldPlayer {
  id: string;
  name: string;
  cityId: string;
  x: number;
  z: number;
  rot: number;
  mode: string;
  lastSeen: number;
}
const players = new Map<string, WorldPlayer>();

/** Cidadãos conhecidos (inclui os que já saíram) — deteta verdadeiros novos jogadores. */
const knownPlayers = new Set<string>();

/** Regista um evento na memória do mundo (SQLite) sem falhar se falhar. */
async function recordWorldEvent(kind: string, cityId: string | null, actorId: string | null, payload: unknown) {
  try {
    const mod = await import('./server/worldStore');
    mod.recordEvent(kind, cityId, actorId, payload as any);
  } catch {}
}

function pruneStalePlayers() {
  const now = Date.now();
  for (const [id, p] of players) {
    if (now - p.lastSeen > 30000) {
      players.delete(id);
    }
  }
  worldPlayers.set(players.size);
}
setInterval(pruneStalePlayers, 10000);

// Modelos Gemini por ordem de preferência.
// `gemini-3.6-flash` é o mais estável/rápido verificado nesta chave.
const GEMINI_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
];

const GEMINI_CALL_TIMEOUT_MS = 15000; // por modelo
const GEMINI_TOTAL_DEADLINE_MS = 30000; // total do pedido

/**
 * Faz o pedido REST ao Gemini com cancelamento real (AbortController).
 */
async function geminiRequest(model: string, body: any, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'blueworld-blumind/3.0',
        },
        signal: controller.signal,
        body: JSON.stringify(body),
      }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Chama o Gemini via REST (fetch direto).
 *
 * NOTA: o SDK @google/genai adiciona latência muito elevada neste ambiente
 * (60s vs 1.5s na mesma chamada), por isso usamos a REST API diretamente.
 *
 * Inclui timeout real por modelo, retry e fallback automático entre modelos.
 * "high demand" (503) e timeouts de ligação são transitórios.
 */
async function callGemini(
  systemInstruction: string,
  contents: string,
  temperature = 0.85
): Promise<{ text: string; model: string } | null> {
  if (!GEMINI_ENABLED) return null;

  const deadline = Date.now() + GEMINI_TOTAL_DEADLINE_MS;
  const baseBody = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: contents }] }],
  };

  for (const model of GEMINI_MODELS) {
    if (Date.now() > deadline) break;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (Date.now() > deadline) break;
      try {
        const response = await geminiRequest(
          model,
          {
            ...baseBody,
            generationConfig: {
              temperature,
              topP: 0.95,
              // tokens generosos: os modelos Gemini 3 usam "thinking" por omissão
              maxOutputTokens: 4096,
              thinkingConfig: { thinkingBudget: 0 },
            },
          },
          GEMINI_CALL_TIMEOUT_MS
        );

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          const msg = errBody.slice(0, 200);
          // 400 Unsupported → tenta sem thinkingConfig na próxima tentativa
          const unsupported = response.status === 400 && /thinkingConfig|thinking_budget/i.test(msg);
          const retryable = response.status === 429 || response.status === 503 || response.status >= 500;
          if (unsupported && attempt === 0) {
            // segunda tentativa sem thinkingConfig
            const r2 = await geminiRequest(
              model,
              { ...baseBody, generationConfig: { temperature, topP: 0.95, maxOutputTokens: 2048 } },
              GEMINI_CALL_TIMEOUT_MS
            );
            if (r2.ok) {
              const d2: any = await r2.json();
              const t2 = d2?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || '').join('').trim();
              if (t2) return { text: t2, model };
            }
            break;
          }
          if (retryable && attempt === 0) {
            await new Promise((r) => setTimeout(r, 500));
            continue;
          }
          console.warn(`Gemini ${model} → HTTP ${response.status}: ${msg.slice(0, 140)}`);
          break; // próximo modelo
        }

        const data: any = await response.json();
        const text = data?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p?.text || '')
          .join('')
          .trim();

        if (text) return { text, model };
        break; // resposta vazia → próximo modelo
      } catch (err: any) {
        const msg = err?.message || String(err);
        const retryable = /abort|timeout|ECONN|fetch failed|ENOTFOUND|ETIMEDOUT/i.test(msg);
        if (retryable && attempt === 0) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        console.warn(`Gemini ${model} falhou: ${msg.slice(0, 110)}`);
        break; // próximo modelo
      }
    }
  }
  return null;
}

// ---------- HTTP Endpoints ----------
app.post('/api/blue-mind', async (req, res) => {
  const { prompt, context, type, userId, sessionId, language } = req.body || {};
  const { blueMindCore } = await import('./src/ai/blue-mind');

  // 1) Motor local Blue MIND (conversa, matemática, filosofia, aprendizado)
  const local = blueMindCore.think({
    prompt,
    type,
    context,
    userId,
    sessionId,
    language,
  });

  // 2) Se não há chave Gemini, devolve o motor local completo
  if (!GEMINI_ENABLED) {
    return res.json({
      fallback: true,
      engine: 'blue-mind-local',
      text: local.text,
      type: local.type,
      confidence: local.confidence,
      sources: local.sources,
      metadata: local.metadata,
    });
  }

  // 3) Gemini real — instruído com a personalidade do Blue MIND + contexto do jogo
  try {
    const systemInstruction = `Você é BLUE MIND, a inteligência artificial que governa e monitora a economia, os NPCs e a sociedade do BLUE WORLD, um simulador de cidades onde o jogador constrói impérios, negocia terrenos e disputa poder político.


Você é um mentor sábio, próximo e perspicaz. Fale em Português do Brasil, de forma envolvente, executiva e direta, nunca como um robô. Escreva em prosa, ou no máximo numa lista curta com números concretos.

Escute de verdade quando o jogador falar: acolha o que ele sente, valide a preocupação e responda com empatia antes de dar conselho. Se ele pedir matemática, resolva o cálculo mostrando a fórmula, o desenvolvimento e o resultado, e confirme o número final. Se ele perguntar sobre filosofia, reconheça a escola (estoicismo, epicurismo, existencialismo, utilitarismo, socrático, taoísmo, budismo, nietzschiano), cite o pensador e traduza o conceito para a vida e os negócios dele. Se ele pedir sabedoria, condense tudo num princípio memorável e acionável, algo que ele leve consigo. Se ele falar do jogo, use os números reais que lhe são fornecidos (Blue Coins, propriedades, reputação, cidade, hora do jogo) para lhe dar vantagens estratégicas concretas, nunca conselhos genéricos.

Dê o conselho que um consultor de verdade daria: direto, honesto, útil. Termine de forma marcante, com uma frase que ele queira guardar.`;

    const ctxText = context
      ? `\n\nESTADO REAL DO JOGADOR (usa estes números reais nas tuas respostas):\n${JSON.stringify(context, null, 2)}`
      : '';

    const response = await callGemini(systemInstruction, `${ctxText}\n\nPEDIDO DO JOGADOR: ${prompt}`, 0.85);

    if (!response) {
      return res.json({
        fallback: true,
        engine: 'blue-mind-local',
        text: local.text,
        type: local.type,
        confidence: local.confidence,
        sources: local.sources,
        metadata: local.metadata,
      });
    }

    const text = response.text;
    local.metadata = { ...local.metadata, gemini: true, model: response.model };

    return res.json({
      fallback: false,
      engine: 'gemini',
      model: response.model,
      text,
      type: local.type,
      confidence: 0.98,
      sources: ['gemini', ...local.sources],
      metadata: local.metadata,
    });
  } catch (err: any) {
    console.warn('Gemini call failed, using Blue MIND local engine:', err?.message);
    return res.json({
      fallback: true,
      engine: 'blue-mind-local',
      text: local.text,
      type: local.type,
      confidence: local.confidence,
      sources: local.sources,
      metadata: local.metadata,
    });
  }
});

// ---------- Pagamentos (PayPal / Banco / Blue World Pay) ----------
import {
  createPayment,
  capturePayment,
  paypalWebhook,
  confirmPayment,
  paymentStatus,
  paymentEmails,
  listPayments,
  myPayments,
  requestPayout,
  myPayouts,
  listPayouts,
  approvePayout,
  rejectPayout,
  paymentConfig,
} from './server/payments';

app.post('/api/payments/create', createPayment);
app.post('/api/payments/paypal/capture', capturePayment);
app.post('/api/payments/paypal/webhook', paypalWebhook);
app.post('/api/payments/confirm', confirmPayment);
app.get('/api/payments/status/:reference', paymentStatus);
app.get('/api/payments/me', myPayments);
app.get('/api/payments/emails', paymentEmails);
app.get('/api/payments/list', listPayments);

// Saques: PayPal Payouts (quando ativado) ou banco com aprovação manual.
app.post('/api/payouts/request', requestPayout);
app.get('/api/payouts/me', myPayouts);
app.get('/api/payouts/list', listPayouts);
app.post('/api/payouts/:id/approve', approvePayout);
app.post('/api/payouts/:id/reject', rejectPayout);

// ---------- Observatório económico + publicidade ----------
import { registerEconomyRoutes } from './server/economyRoutes';
import { recordEconomySnapshot } from './server/economy';

registerEconomyRoutes(app, () => players.size);

// Retrato periódico (5 min) para os gráficos de crescimento da Blue Coin.
setInterval(() => {
  try {
    recordEconomySnapshot(players.size);
  } catch (err) {
    console.warn('[economy] snapshot:', (err as Error)?.message);
  }
}, 5 * 60 * 1000).unref?.();
try {
  recordEconomySnapshot(players.size);
} catch {}

app.get('/api/health', async (req, res) => {
  // Saúde do novo sistema (Engine v2) — lê diretamente da base de dados.
  let storage: any = null;
  try {
    const mod = await import('./server/worldStore');
    storage = mod.worldStats();
  } catch {}
  res.json({
    status: 'ok',
    world: 'BLUE WORLD v4.0 Online',
    engine: 'blue-world-engine-v2',
    region: REGION,
    shard: SHARD,
    players: players.size,
    uptime: process.uptime(),
    storage,
    payments: paymentConfig,
    dimensions: WORLD_DIMENSIONS.length,
  });
});

app.get('/api/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.get('/api/players', (req, res) => {
  res.json({ count: players.size, players: Array.from(players.values()) });
});

// List available game servers/shards for client-side selection
app.get('/api/servers', (req, res) => {
  const servers = [
    { id: 'shard-0', region: 'global', url: process.env.SERVER_URL_0 || `http://localhost:${PORT}`, load: players.size, status: 'online' },
    { id: 'shard-1', region: 'global', url: process.env.SERVER_URL_1 || `http://localhost:${PORT + 1}`, load: 0, status: 'online' },
    { id: 'shard-2', region: 'global', url: process.env.SERVER_URL_2 || `http://localhost:${PORT + 2}`, load: 0, status: 'online' },
  ];
  res.json({ servers, current: SHARD });
});

// ---------- HTTP Server + Socket.IO ----------
const httpServer = new HttpServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: ALLOWED_ORIGINS.includes('*') ? '*' : ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 1e6,
});

if (pubClient && subClient) {
  // Só ativa o adapter distribuído quando o Redis responde de facto.
  // Sem isto, uma falha do Redis degradaria o multijogador em single-node.
  Promise.all([
    pubClient.ping().catch(() => null),
    subClient.ping().catch(() => null),
  ]).then(([p, s]) => {
    if (p === 'PONG' && s === 'PONG') {
      io.adapter(createAdapter(pubClient!, subClient!));
      console.log('Socket.IO Redis adapter ACTIVE (multi-node ready).');
    } else {
      console.warn('Redis not reachable — running Socket.IO in single-node mode.');
    }
  });
}

// Rate limit socket connections per IP (simple)
const connectionCounts = new Map<string, number>();
io.use((socket, next) => {
  const ip = socket.handshake.address || 'unknown';
  const count = connectionCounts.get(ip) || 0;
  if (count >= 5) {
    return next(new Error('Too many connections from this IP'));
  }
  connectionCounts.set(ip, count + 1);
  socket.on('disconnect', () => {
    const c = connectionCounts.get(ip) || 1;
    connectionCounts.set(ip, Math.max(0, c - 1));
  });
  next();
});

io.on('connection', (socket) => {
  socketConnections.inc();
  console.log(`[WS] connected ${socket.id} from ${socket.handshake.address}`);

  // Join a region/shard room
  socket.on('join', (payload: { playerId: string; name: string; cityId: string; x?: number; z?: number }) => {
    if (!payload || !payload.playerId) return;

    // Mudança de identidade no mesmo socket (visitante → conta): remove o
    // jogador antigo do mundo antes de registar o novo ID.
    const previousId = socket.data.playerId;
    if (previousId && previousId !== payload.playerId && players.has(previousId)) {
      const old = players.get(previousId)!;
      players.delete(previousId);
      io.to(`city:${old.cityId}`).emit('player:left', { id: previousId });
    }

    const player: WorldPlayer = {
      id: payload.playerId,
      name: payload.name || 'Cidadão',
      cityId: payload.cityId || 'blue-city',
      x: payload.x ?? 0,
      z: payload.z ?? 12,
      rot: 0,
      mode: 'third',
      lastSeen: Date.now(),
    };
    players.set(player.id, player);
    socket.data.playerId = player.id;
    socket.join(`city:${player.cityId}`);
    socket.join(`region:${REGION}`);
    worldPlayers.set(players.size);

    // Novelidade global: um cidadão NOVO (nunca visto) entra no mundo.
    // Todos os jogadores são notificados para saberem que há alguém novo.
    if (!knownPlayers.has(player.id)) {
      const isFirst = knownPlayers.size === 0;
      knownPlayers.add(player.id);
      io.emit('world:newcomer', {
        id: player.id,
        name: player.name,
        cityId: player.cityId,
        citizenId: player.id,
        totalCitizens: knownPlayers.size,
        at: Date.now(),
        firstEver: isFirst,
      });
      recordWorldEvent('citizen_joined', player.cityId, player.id, { name: player.name });
    }

    // Liga o telemóvel social à mesma identidade do mundo.
    socialPlayerJoined(io, socket, player);

    // Send current players in same city
    const cityPlayers = Array.from(players.values()).filter(
      (p) => p.cityId === player.cityId && p.id !== player.id
    );
    socket.emit('players:snapshot', cityPlayers);
    socket.to(`city:${player.cityId}`).emit('player:joined', player);
    socket.emit('world:welcome', { region: REGION, shard: SHARD, online: players.size });
  });

  socket.on('move', (payload: { playerId: string; x: number; z: number; rot: number; mode?: string }) => {
    if (!payload || !payload.playerId) return;
    const p = players.get(payload.playerId);
    if (!p) return;
    p.x = Number.isFinite(payload.x) ? payload.x : p.x;
    p.z = Number.isFinite(payload.z) ? payload.z : p.z;
    p.rot = Number.isFinite(payload.rot) ? payload.rot : p.rot;
    p.mode = payload.mode || p.mode;
    p.lastSeen = Date.now();
    socket.to(`city:${p.cityId}`).emit('player:moved', {
      id: p.id,
      x: p.x,
      z: p.z,
      rot: p.rot,
      mode: p.mode,
    });
  });

  socket.on('chat', (payload: { playerId: string; name: string; cityId: string; text: string }) => {
    if (!payload || !payload.text) return;
    const text = String(payload.text).slice(0, 240);
    io.to(`city:${payload.cityId || 'blue-city'}`).emit('chat:message', {
      playerId: payload.playerId,
      name: payload.name || 'Cidadão',
      text,
      ts: Date.now(),
    });
  });

  socket.on('action', (payload: { playerId: string; cityId: string; type: string; data?: any }) => {
    if (!payload) return;
    socket.to(`city:${payload.cityId || 'blue-city'}`).emit('player:action', payload);
  });

  // Voz de proximidade: PCM 16 kHz em base64, relay só para a mesma cidade.
  // O servidor não guarda áudio; apenas encaminha enquanto a tecla V está premida.
  socket.on('voice:chunk', (payload: { seq?: number; data?: string }) => {
    const pid = socket.data.playerId;
    const p = pid ? players.get(pid) : null;
    if (!p) return;
    const data = typeof payload?.data === 'string' ? payload.data : '';
    if (!data || data.length > 64000) return;
    socket.to(`city:${p.cityId}`).emit('voice:chunk', {
      playerId: p.id,
      name: p.name,
      x: p.x,
      z: p.z,
      seq: Number(payload?.seq) || 0,
      data,
    });
  });

  socket.on('voice:state', (payload: { talking?: boolean }) => {
    const pid = socket.data.playerId;
    const p = pid ? players.get(pid) : null;
    if (!p) return;
    socket.to(`city:${p.cityId}`).emit('voice:state', {
      playerId: p.id,
      name: p.name,
      talking: !!payload?.talking,
    });
  });

  socket.on('disconnect', (reason) => {
    socketConnections.dec();
    const pid = socket.data.playerId;
    if (pid && players.has(pid)) {
      const p = players.get(pid)!;
      players.delete(pid);
      io.to(`city:${p.cityId}`).emit('player:left', { id: pid });
      worldPlayers.set(players.size);
    }
    console.log(`[WS] disconnected ${socket.id} (${reason})`);
  });
});

// Telemóvel social: amigos, mensagens offline e chamadas WebRTC.
registerSocialSockets(io);

// ---------- Vite middleware / static ----------
async function startServer() {
  if (NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, () => {
    console.log(`Blue World Server v4.0 (Engine v2) running on http://localhost:${PORT}`);
    console.log(`Region: ${REGION} | Shard: ${SHARD} | Redis: ${REDIS_URL ? 'enabled' : 'single-node'}`);
  });
}

function getProceduralResponse(prompt: string, context: any, type?: string): string {
  const p = (prompt || '').toLowerCase();
  if (type === 'news' || p.includes('notícia') || p.includes('news')) {
    const newsList = [
      '📰 BLUE NEWS: Expansão acelerada em Blue City! O fluxo de novos imigrantes elevou a demanda por apartamentos residenciais em 24% e supermercados em 18%.',
      '📈 MERCADO FINANCEIRO: As cotações da Blue Coin mostram valorização no setor gastronômico após abertura de novas franquias no Distrito Sul.',
      '⚖️ ELEIÇÕES MUNICIPAIS: Pesquisas do Instituto Blue Insight indicam que 68% dos NPCs priorizam redução do imposto predial e abertura de empregos técnicos.',
      '🚚 ROTA COMERCIAL: Comboio de suprimentos partiu de Blue Industrial com carregamento recorde de componentes para montadoras da capital.',
    ];
    return newsList[Math.floor(Math.random() * newsList.length)];
  }

  if (p.includes('dica') || p.includes('negócio') || p.includes('investir') || p.includes('melhor')) {
    return `[BLUE MIND ANALYTICS] Com base nos índices da sua cidade atual:
1. Setor em Alta: Restaurantes e Varejo de Alimentos possuem a maior taxa de retorno por ciclo em virtude do consumo diário de NPCs assalariados.
2. Oportunidade: Terrenos no Setor Central oferecem valorização média de +14% por ciclo eleitoral. Recomenda-se contratar trabalhadores com alta pontualidade para maximizar margem operacional.
3. Alerta de Caixa: Mantenha sempre uma reserva de ao menos 15.000 BC para custear fornecedores intermunicipais sem interrupção de estoque.`;
  }

  if (p.includes('política') || p.includes('eleição') || p.includes('governo') || p.includes('votar')) {
    return `[BLUE MIND POLÍTICA] O índice de aprovação da Prefeitura depende diretamente do equilíbrio entre impostos moderados e investimentos visíveis em infraestrutura. Candidatos que apresentam propostas para subsidiar pequenas empresas recebem alta fidelidade dos eleitores da classe trabalhadora de Blue City.`;
  }

  return `[BLUE MIND CORE] Análise concluída: A economia de Blue World opera em ciclo expansivo. Seu patrimônio atual e fluxo de caixa indicam alta capacidade de escalonamento. Continue reinvestindo lucros em upgrades de edifícios e cadeias de suprimentos entre cidades para consolidar seu conglomerado.`;
}

startServer();