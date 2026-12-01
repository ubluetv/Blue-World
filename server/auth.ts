/**
 * Autenticação do Blue World.
 *
 * • Registo e login por email + palavra-passe (scrypt + salt)
 * • Login com Google através do ID token do Firebase (verificado no servidor)
 * • Sessões persistentes em data/sessions.json
 * • Contas guardadas em data/users.json
 *
 * Não depende de nenhum provedor externo para o email — funciona
 * imediatamente em qualquer servidor, mesmo sem Firebase configurado.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { syncWallet } from './worldStore';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

const SESSION_DAYS = 30;

/** Todo o cidadão novo recebe 500 BC ao criar conta. */
function newAccountGame(now: string) {
  return {
    blueCoins: 500,
    reputation: 0,
    totalEarned: 0,
    totalTaxesPaid: 0,
    productsSold: 0,
    updatedAt: now,
  };
}

export type AuthProvider = 'email' | 'google';

type StoredUser = {
  id: string;
  email: string;
  name: string;
  provider: AuthProvider;
  passwordHash?: string;
  passwordSalt?: string;
  photoURL?: string;
  citizenId: string;
  createdAt: string;
  lastLoginAt: string;
  game?: {
    blueCoins?: number;
    reputation?: number;
    totalEarned?: number;
    totalTaxesPaid?: number;
    productsSold?: number;
    updatedAt?: string;
  };
};

type StoredSession = {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
};

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  provider: AuthProvider;
  photoURL?: string;
  citizenId: string;
  createdAt: string;
  lastLoginAt: string;
  game?: StoredUser['game'];
};

let users: StoredUser[] = [];
let sessions: StoredSession[] = [];
let loaded = false;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function parseJsonFile<T>(raw: string): T {
  // Alguns editores gravam UTF-8 com BOM; o JSON.parse não o aceita.
  return JSON.parse(raw.replace(/^\uFEFF/, '')) as T;
}

function safeRead<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf8');
    if (!raw.trim()) return fallback;
    return parseJsonFile<T>(raw);
  } catch (err) {
    console.warn(`[auth] Não foi possível ler ${path.basename(file)}:`, (err as Error)?.message);
    return fallback;
  }
}

function writeAtomic(file: string, value: unknown) {
  ensureDataDir();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function load() {
  if (loaded) return;
  ensureDataDir();
  users = safeRead<StoredUser[]>(USERS_FILE, []);
  sessions = safeRead<StoredSession[]>(SESSIONS_FILE, []);
  // Remove sessões expiradas ao arrancar
  const now = Date.now();
  const before = sessions.length;
  sessions = sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
  if (sessions.length !== before) writeAtomic(SESSIONS_FILE, sessions);
  loaded = true;
}

function saveUsers() {
  writeAtomic(USERS_FILE, users);
}

function saveSessions() {
  writeAtomic(SESSIONS_FILE, sessions);
}

function normalizeEmail(email: string) {
  return String(email || '').trim().toLowerCase();
}

function publicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    provider: user.provider,
    photoURL: user.photoURL,
    citizenId: user.citizenId,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    game: user.game,
  };
}

function makeCitizenId(email: string, uid: string) {
  let hash = 0;
  const seed = `${email}:${uid}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const positive = Math.abs(hash).toString(36).toUpperCase().padStart(6, '0');
  return `BW-${positive.slice(0, 4)}-${positive.slice(4, 6)}`;
}

function hashPassword(password: string, salt: string) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, user: StoredUser) {
  if (!user.passwordHash || !user.passwordSalt) return false;
  const candidate = Buffer.from(hashPassword(password, user.passwordSalt), 'hex');
  const stored = Buffer.from(user.passwordHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function createSession(userId: string) {
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const session: StoredSession = {
    token: crypto.randomBytes(32).toString('hex'),
    userId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  sessions.push(session);
  // Limita o histórico de sessões por utilizador
  const userSessions = sessions
    .filter((s) => s.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  if (userSessions.length > 10) {
    const remove = new Set(userSessions.slice(10).map((s) => s.token));
    sessions = sessions.filter((s) => !remove.has(s.token));
  }
  saveSessions();
  return session;
}

function tokenFromRequest(req: Request): string {
  const header = String(req.headers.authorization || '');
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  const alt = req.headers['x-bw-token'];
  if (typeof alt === 'string' && alt) return alt.trim();
  return '';
}

function userFromRequest(req: Request): StoredUser | null {
  load();
  const token = tokenFromRequest(req);
  if (!token) return null;
  const session = sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    sessions = sessions.filter((s) => s.token !== token);
    saveSessions();
    return null;
  }
  return users.find((u) => u.id === session.userId) || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = userFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Entra novamente.' });
    return;
  }
  (req as any).bwUser = user;
  next();
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function validPassword(password: string) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

function authError(res: Response, status: number, error: string, code?: string) {
  res.status(status).json({ error, code });
}

// ——— Configuração do Firebase para validar o login Google ———
function readFirebaseConfig(): { apiKey?: string } {
  // Tenta vários caminhos (raiz e src/config) — o build Docker usa src/config.
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'src/config/firebase.json'),
    path.resolve(process.cwd(), 'dist/config/firebase.json'),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return parseJsonFile(fs.readFileSync(file, 'utf8'));
    } catch {}
  }
  return {};
}

const FIREBASE_API_KEY =
  process.env.FIREBASE_API_KEY || readFirebaseConfig().apiKey || '';

type GoogleIdentity = {
  uid: string;
  email: string;
  name: string;
  photoURL?: string;
};

async function verifyFirebaseIdToken(idToken: string): Promise<GoogleIdentity> {
  if (!FIREBASE_API_KEY) {
    throw new Error('Login Google não configurado no servidor.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    );
    if (!res.ok) throw new Error('Token Google inválido.');
    const data: any = await res.json();
    const account = data?.users?.[0];
    if (!account?.email) throw new Error('A conta Google não tem email verificado.');
    return {
      uid: account.localId || account.userId || account.email,
      email: normalizeEmail(account.email),
      name: account.displayName || account.email.split('@')[0],
      photoURL: account.photoUrl || undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Regista as rotas de autenticação na app Express. */
export function registerAuthRoutes(app: Express) {
  load();

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 80,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas tentativas. Tenta novamente dentro de 15 minutos.' },
  });
  app.use('/api/auth/', limiter);

  app.get('/api/auth/config', (_req, res) => {
    res.json({
      emailEnabled: true,
      googleEnabled: Boolean(FIREBASE_API_KEY),
      sessionDays: SESSION_DAYS,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    load();
    const email = normalizeEmail(req.body?.email);
    const name = String(req.body?.name || '').trim();
    const password = String(req.body?.password || '');

    if (!validEmail(email)) return authError(res, 400, 'Escreve um email válido.', 'invalid_email');
    if (name.length < 2 || name.length > 40)
      return authError(res, 400, 'O nome deve ter entre 2 e 40 caracteres.', 'invalid_name');
    if (!validPassword(password))
      return authError(res, 400, 'A palavra-passe deve ter pelo menos 8 caracteres.', 'weak_password');

    if (users.some((u) => u.email === email))
      return authError(res, 409, 'Já existe uma conta com este email. Entra em vez de criar outra.', 'email_taken');

    const now = new Date().toISOString();
    const id = `u-${crypto.randomBytes(10).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const user: StoredUser = {
      id,
      email,
      name,
      provider: 'email',
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      citizenId: makeCitizenId(email, id),
      createdAt: now,
      lastLoginAt: now,
      game: newAccountGame(now),
    };
    users.push(user);
    saveUsers();

    const session = createSession(user.id);
    res.status(201).json({ token: session.token, user: publicUser(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    load();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const user = users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user)) {
      return authError(res, 401, 'Email ou palavra-passe incorretos.', 'bad_credentials');
    }
    user.lastLoginAt = new Date().toISOString();
    saveUsers();
    const session = createSession(user.id);
    res.json({ token: session.token, user: publicUser(user) });
  });

  app.post('/api/auth/google', async (req, res) => {
    load();
    const idToken = String(req.body?.idToken || '');
    if (!idToken) return authError(res, 400, 'Token Google em falta.', 'missing_token');
    try {
      const identity = await verifyFirebaseIdToken(idToken);
      let user = users.find((u) => u.email === identity.email);
      const now = new Date().toISOString();
      if (!user) {
        user = {
          id: `g-${crypto.randomBytes(10).toString('hex')}`,
          email: identity.email,
          name: identity.name,
          provider: 'google',
          photoURL: identity.photoURL,
          citizenId: makeCitizenId(identity.email, identity.uid),
          createdAt: now,
          lastLoginAt: now,
          game: newAccountGame(now),
        };
        users.push(user);
      } else {
        user.lastLoginAt = now;
        user.provider = 'google';
        if (identity.photoURL) user.photoURL = identity.photoURL;
        if (!user.name) user.name = identity.name;
      }
      saveUsers();
      const session = createSession(user.id);
      res.json({ token: session.token, user: publicUser(user) });
    } catch (err: any) {
      console.warn('[auth] Google login falhou:', err?.message);
      authError(res, 401, 'Não foi possível validar a conta Google. Tenta novamente.', 'google_failed');
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = (req as any).bwUser as StoredUser;
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    load();
    const token = tokenFromRequest(req);
    if (token) {
      sessions = sessions.filter((s) => s.token !== token);
      saveSessions();
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/password', requireAuth, (req, res) => {
    const user = (req as any).bwUser as StoredUser;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (user.passwordHash && !verifyPassword(currentPassword, user)) {
      return authError(res, 401, 'A palavra-passe atual não está correta.', 'bad_password');
    }
    if (!validPassword(newPassword))
      return authError(res, 400, 'A nova palavra-passe deve ter pelo menos 8 caracteres.', 'weak_password');
    const salt = crypto.randomBytes(16).toString('hex');
    user.passwordSalt = salt;
    user.passwordHash = hashPassword(newPassword, salt);
    saveUsers();
    res.json({ ok: true });
  });

  /** Guarda o progresso essencial da conta (carteira, reputação). */
  app.put('/api/auth/state', requireAuth, (req, res) => {
    const user = (req as any).bwUser as StoredUser;
    const body = req.body || {};
    const number = (v: any, min: number, max: number) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return undefined;
      return Math.max(min, Math.min(max, Math.round(n)));
    };
    user.game = {
      ...user.game,
      blueCoins: number(body.blueCoins, 0, 1_000_000_000),
      reputation: number(body.reputation, 0, 100),
      totalEarned: number(body.totalEarned, 0, 10_000_000_000),
      totalTaxesPaid: number(body.totalTaxesPaid, 0, 10_000_000_000),
      productsSold: number(body.productsSold, 0, 10_000_000),
      updatedAt: new Date().toISOString(),
    };
    saveUsers();
    // Mantém a carteira autoritativa do mundo sincronizada com a conta.
    try {
      syncWallet(user.id, user.citizenId, user.game?.blueCoins ?? 0, user.game?.reputation ?? 0);
    } catch (err) {
      console.warn('[auth] sync carteira:', (err as Error)?.message);
    }
    res.json({ ok: true, game: user.game });
  });

  console.log(`[auth] Contas: ${users.length} | Google: ${FIREBASE_API_KEY ? 'ativo' : 'indisponível'}`);
}

/** Atualiza campos do progresso de uma conta (usado pela economia do mundo). */
export function updateUserGame(
  userId: string,
  patch: Partial<NonNullable<StoredUser['game']>>
): PublicUser | null {
  load();
  const user = users.find((u) => u.id === userId);
  if (!user) return null;
  user.game = {
    ...user.game,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveUsers();
  return publicUser(user);
}

/** Utilizador autenticado (para futuras rotas protegidas). */
export { requireAuth, userFromRequest };
