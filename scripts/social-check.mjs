// scripts/social-check.mjs — teste de integração do telemóvel Blue World.
// Corre contra o servidor de produção em http://localhost:3100.
import { io } from 'socket.io-client';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BW_URL || 'http://localhost:3100';
const results = [];
let failed = 0;

function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
}

function waitFor(socket, event, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout à espera de ${event}`));
    }, timeout);
    const handler = (payload) => {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.once(event, handler);
  });
}

function connect() {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, { transports: ['websocket'], reconnection: false, timeout: 5000 });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
const email = `teste.${suffix.toLowerCase()}@blueworld.local`;
const password = 'BlueWorld#2026';

// ——— 1. Autenticação ———
const registerRes = await fetch(`${BASE}/api/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password, name: `Cidadão ${suffix}` }),
});
const registerBody = await registerRes.json().catch(() => ({}));
check('registo de conta', registerRes.ok && !!registerBody.token, `${registerRes.status} ${registerBody?.error || ''}`);
check('saldo inicial 500 BC', Number(registerBody?.user?.game?.blueCoins) === 500, String(registerBody?.user?.game?.blueCoins));

const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const loginBody = await loginRes.json().catch(() => ({}));
check('login de conta', loginRes.ok && !!loginBody.token, `${loginRes.status} ${loginBody?.error || ''}`);

const meRes = await fetch(`${BASE}/api/auth/me`, {
  headers: { Authorization: `Bearer ${loginBody.token}` },
});
const meBody = await meRes.json().catch(() => ({}));
check('sessão /me', meRes.ok && meBody?.user?.email === email, `${meRes.status}`);

const badLogin = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'errada-123' }),
});
check('password errada rejeitada', badLogin.status === 401, String(badLogin.status));

// ——— 2. Social ———
const A = `BW-TEST-A-${suffix}`;
const B = `BW-TEST-B-${suffix}`;

const socketA = await connect();
const stateA0 = waitFor(socketA, 'social:state');
socketA.emit('social:hello', { id: A, name: `Alice ${suffix}`, citizenId: A });
const initialA = await stateA0;
check('social hello A', initialA?.me?.id === A, initialA?.me?.id);
check('extensão gerada', /^\d{3}$/.test(initialA?.me?.extension || ''), initialA?.me?.extension);

const socketB = await connect();
const stateB0 = waitFor(socketB, 'social:state');
socketB.emit('social:hello', { id: B, name: `Bruno ${suffix}`, citizenId: B });
const initialB = await stateB0;
check('social hello B', initialB?.me?.id === B, initialB?.me?.id);

const online = await waitFor(socketA, 'social:online').catch(() => null);
check('presença online partilhada', Array.isArray(online) && online.some((p) => p.id === B), online?.map((p) => p.id).join(','));

// Pedido de amizade
const reqEvent = waitFor(socketB, 'social:request');
socketA.emit('social:friend-request', { to: B, toName: `Bruno ${suffix}` });
const req = await reqEvent.catch((err) => ({ error: err.message }));
check('pedido de amizade chega a B', req?.from === A && !!req?.id, req?.error || req?.id);

const friendA = waitFor(socketA, 'social:friend');
const friendB = waitFor(socketB, 'social:friend');
socketB.emit('social:friend-accept', { from: A });
const [fa, fb] = await Promise.all([friendA, friendB]).catch(() => [null, null]);
check('amizade criada nos dois lados', fa?.friend?.id === B && fb?.friend?.id === A);

// Mensagem direta
const dmB = waitFor(socketB, 'social:dm');
const dmSent = waitFor(socketA, 'social:dm:sent');
socketA.emit('social:dm', { to: B, text: `Olá Bruno ${suffix}`, toName: `Bruno ${suffix}` });
const [msgIn, msgSent] = await Promise.all([dmB, dmSent]).catch(() => [null, null]);
check('mensagem entregue a B', msgIn?.text === `Olá Bruno ${suffix}` && msgIn?.from === A, msgIn?.id);
check('confirmação ao remetente', !!msgIn?.id && msgSent?.id === msgIn.id, msgSent?.id);

const readAck = waitFor(socketB, 'social:read:ack');
socketB.emit('social:read', { from: A });
const ack = await readAck.catch(() => null);
check('confirmação de leitura', ack?.from === A, JSON.stringify(ack));

// Chamada
const incoming = waitFor(socketA, 'call:incoming');
const ringing = waitFor(socketB, 'call:ringing');
socketB.emit('call:invite', { to: A, toName: `Alice ${suffix}` });
const [inc, ring] = await Promise.all([incoming, ringing]).catch(() => [null, null]);
check('chamada toca em A', inc?.from?.id === B && !!inc?.callId, inc?.callId);
check('chamador recebe ringing', ring?.to?.id === A, ring?.callId);

const acceptedA = waitFor(socketA, 'call:accepted');
const acceptedB = waitFor(socketB, 'call:accepted');
socketA.emit('call:accept', { callId: inc?.callId });
const [accA, accB] = await Promise.all([acceptedA, acceptedB]).catch(() => [null, null]);
check('chamada aceite dos dois lados', !!inc?.callId && accA?.callId === inc.callId && accB?.callId === inc.callId);

const signal = waitFor(socketA, 'call:signal');
socketB.emit('call:signal', { callId: inc?.callId, data: { type: 'offer', sdp: { type: 'offer', sdp: 'v=0' } } });
const sig = await signal.catch(() => null);
check('sinalização WebRTC encaminhada', sig?.from === B && sig?.data?.type === 'offer');

const endedA = waitFor(socketA, 'call:ended');
const endedB = waitFor(socketB, 'call:ended');
socketA.emit('call:end', { callId: inc?.callId, duration: 1200 });
const [endA, endB] = await Promise.all([endedA, endedB]).catch(() => [null, null]);
check('chamada terminada nos dois lados', !!inc?.callId && endA?.callId === inc.callId && endB?.callId === inc.callId);

// Mensagem offline
socketA.disconnect();
await new Promise((r) => setTimeout(r, 350));
const dmOfflineSent = waitFor(socketB, 'social:dm:sent');
socketB.emit('social:dm', { to: A, text: `Mensagem offline ${suffix}`, toName: `Alice ${suffix}` });
await dmOfflineSent.catch(() => null);

const socketA2 = await connect();
const stateA2 = waitFor(socketA2, 'social:state');
socketA2.emit('social:hello', { id: A, name: `Alice ${suffix}`, citizenId: A });
const restored = await stateA2;
check(
  'mensagem offline entregue ao reconectar',
  restored?.messages?.some((m) => m.text === `Mensagem offline ${suffix}`),
  `${restored?.messages?.length ?? 0} mensagens`
);
check('amizade persiste após reconexão', restored?.friends?.some((f) => f.id === B), `${restored?.friends?.length ?? 0} amigos`);

socketB.disconnect();
socketA2.disconnect();

// ——— 3. Persistência em disco ———
await new Promise((r) => setTimeout(r, 900));
const socialFile = path.resolve(process.cwd(), 'data', 'social.json');
const store = fs.existsSync(socialFile) ? JSON.parse(fs.readFileSync(socialFile, 'utf8').replace(/^\uFEFF/, '')) : null;
check('data/social.json gravado', !!store, socialFile);
check('perfis guardados', !!store?.profiles?.[A] && !!store?.profiles?.[B]);
check(
  'mensagens guardadas',
  Array.isArray(store?.messages) && store.messages.some((m) => m.text === `Olá Bruno ${suffix}`),
  `${store?.messages?.length ?? 0}`
);
check('chamadas guardadas', Array.isArray(store?.calls) && store.calls.some((c) => c.id === inc?.callId));

// ——— 4. Limpeza da conta de teste ———
const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${loginBody.token}` },
});
check('logout', logoutRes.ok, String(logoutRes.status));

console.log(`\n${results.length - failed}/${results.length} verificações passaram.`);
if (failed > 0) process.exit(1);
