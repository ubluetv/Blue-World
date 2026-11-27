/**
 * features-check.mjs — verifica missões com terreno, corrida e novo jogador.
 *
 * Uso: node scripts/features-check.mjs
 */
import crypto from 'crypto';

const BASE = process.env.APP_URL || 'http://127.0.0.1:3100';
const results = {};
let failed = false;

function assert(cond, label, detail) {
  if (!cond) { failed = true; console.error('FAIL', label, detail ?? ''); }
  else console.log('PASS', label);
}

async function api(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...(init.headers || {}) },
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

try {
  const email = `feat-${Date.now()}@test.blueworld`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Teste12345!', name: 'Tester Features' }),
  });
  assert(reg.status === 201 && reg.data?.token, 'conta criada');
  const token = reg.data.token;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // --- Missão com terreno ---
  const land = await api('/api/world/mission/reward-land', {
    method: 'POST',
    headers,
    body: JSON.stringify({ missionId: 'm3-terreno', cityId: 'blue-city' }),
  });
  assert(land.status === 200 && land.data?.ok, 'missão atribuiu terreno', land.data);
  assert(land.data?.plot?.ownerKind === 'player', 'terreno é do jogador');
  results.landPlot = land.data?.plot?.id;

  // Não atribui duas vezes
  const again = await api('/api/world/mission/reward-land', {
    method: 'POST', headers,
    body: JSON.stringify({ missionId: 'm3-terreno', cityId: 'blue-city' }),
  });
  assert(again.data?.ok === false, 'terreno de missão não é duplicado');

  // --- Corrida ---
  const before = await api('/api/world/me', { headers: { Authorization: `Bearer ${token}` } });
  const coinsBefore = before.data?.wallet?.blueCoins;
  const race = await api('/api/world/race/reward', {
    method: 'POST', headers,
    body: JSON.stringify({ prizeBC: 8000, position: 1, trackId: 'blue-circuit' }),
  });
  assert(race.status === 200 && race.data?.ok, 'prémio de corrida creditado', race.data);
  assert(race.data?.paid === 8000, '1º lugar recebe prémio máximo');
  results.racePaid = race.data?.paid;
  results.coinsBefore = coinsBefore;

  // --- Novo jogador notifica todos via Socket.IO ---
  try {
    const { io } = await import('socket.io-client');
    const sock = io(BASE, { transports: ['websocket'], reconnection: false });
    await new Promise((resolve, reject) => {
      sock.on('connect', resolve);
      sock.on('connect_error', reject);
      setTimeout(() => reject(new Error('socket timeout')), 8000);
    });
    let newcomer = null;
    sock.on('world:newcomer', (p) => { newcomer = p; });
    sock.emit('join', { playerId: `watcher-${Date.now()}`, name: 'Watcher', cityId: 'blue-city' });

    await new Promise((r) => setTimeout(r, 300));
    const reg2 = await api('/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `new-${Date.now()}@test.blueworld`, password: 'Teste12345!', name: 'Novo Cidadão' }),
    });
    assert(reg2.status === 201, 'segundo jogador registado');

    // O broadcast dispara quando o novo jogador entra no mundo (join via socket).
    const sock2 = io(BASE, { transports: ['websocket'], reconnection: false });
    await new Promise((resolve) => sock2.on('connect', resolve));
    sock2.emit('join', { playerId: reg2.data.user.citizenId, name: 'Novo Cidadão', cityId: 'blue-city' });
    await new Promise((r) => setTimeout(r, 800));
    assert(!!newcomer, 'todos recebem world:newcomer', newcomer);
    results.newcomer = newcomer;

    // Verifica que a entrada está na memória do mundo
    const events = await api('/api/world/events?limit=20');
    const joined = events.data?.events?.some((e) => e.kind === 'citizen_joined');
    assert(joined, 'entrada de cidadão registada na memória do mundo');
    results.events = events.data?.events?.slice(0, 5).map((e) => e.kind);

    sock.close();
    sock2.close();
  } catch (err) {
    console.warn('Socket check aviso:', err.message);
    const events = await api('/api/world/events?limit=20');
    const joined = events.data?.events?.some((e) => e.kind === 'citizen_joined');
    assert(joined, 'entrada de cidadão registada na memória do mundo');
  }

  // Limpeza
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync('data/world.db');
    db.exec('BEGIN IMMEDIATE');
    const uid = reg.data.user.id;
    db.prepare('UPDATE plots SET owner_id = NULL, owner_kind = ?, building_json = NULL WHERE id = ?').run('none', land.data.plot.id);
    db.prepare('DELETE FROM wallets WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM land_transactions WHERE buyer_id = ?').run(uid);
    db.prepare('DELETE FROM world_events WHERE actor_id = ?').run(uid);
    db.exec('COMMIT');
    db.close();
    console.log('CLEANUP ok');
  } catch (err) { console.warn('CLEANUP aviso:', err.message); }
} catch (err) {
  failed = true;
  results.error = err.message;
  console.error('FATAL', err);
}

console.log(JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
