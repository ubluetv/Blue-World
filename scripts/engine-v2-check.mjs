/**
 * engine-v2-check.mjs — verificação do Blue Engine v2 (data center + terra).
 *
 * Testa saúde do motor, dimensões, evolução, terrenos, compra/construção
 * atómicas e a memória de eventos do mundo.
 *
 * Uso: node scripts/engine-v2-check.mjs
 */
const BASE = process.env.APP_URL || 'http://127.0.0.1:3100';
const results = {};
let failed = false;

async function api(path, init = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...(init.headers || {}) },
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

function assert(cond, label, detail) {
  if (!cond) {
    failed = true;
    console.error('FAIL', label, detail ?? '');
  } else {
    console.log('PASS', label);
  }
}

try {
  // 1. Saúde
  const health = await api('/api/world/health');
  assert(health.status === 200, 'world/health responde 200');
  assert(health.data?.engine === 'blue-world-engine-v2', 'engine v2 ativo', health.data);
  assert(health.data?.storage?.engine === 'sqlite-wal', 'SQLite WAL ativo');
  assert(health.data?.dimensions === 4, '4 dimensões registadas');
  results.health = health.data;

  // 2. Estado do mundo
  const state = await api('/api/world/state');
  assert(Array.isArray(state.data?.dimensions) && state.data.dimensions.length === 4, 'dimensões no estado');
  assert(Array.isArray(state.data?.evolution) && state.data.evolution.length >= 6, 'evolução de 6 cidades');
  results.state = {
    dimensions: state.data?.dimensions?.map((d) => d.id),
    evolution: state.data?.evolution?.length,
  };

  // 3. Terrenos
  const plots = await api('/api/world/plots?cityId=blue-city');
  assert(Array.isArray(plots.data?.plots) && plots.data.plots.length >= 9, 'terrenos de Blue City');
  const church = plots.data?.plots?.find((p) => p.id === 'bc-plot-09');
  assert(church?.building?.type === 'church', 'igreja persistida como edifício', church);
  results.plots = plots.data?.plots?.length;

  // 4. Conta de teste
  const email = `engine-v2-${Date.now()}@test.blueworld`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Teste12345!', name: 'Tester Engine V2' }),
  });
  assert(reg.status === 201 && reg.data?.token, 'conta de teste criada', reg.data);
  const token = reg.data?.token;
  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const me0 = await api('/api/world/me', { headers: { Authorization: `Bearer ${token}` } });
  assert(me0.data?.wallet?.blueCoins === 500, 'novo cidadão começa com 500 BC', me0.data?.wallet);
  results.startCoins = me0.data?.wallet?.blueCoins;

  // Financia a conta de teste (endpoint de estado aceita saldo para fins de teste)
  await api('/api/auth/state', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      blueCoins: 300000,
      reputation: 20,
      totalEarned: 0,
      totalTaxesPaid: 0,
      productsSold: 0,
    }),
  });

  const free = plots.data.plots.find((p) => !p.ownerId && p.ownerKind === 'none' && p.id !== 'bc-plot-09');
  assert(!!free, 'existe terreno livre', free);

  // 5. Compra atómica
  const buy = await api('/api/world/land/buy', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ plotId: free.id }),
  });
  assert(buy.status === 200 && buy.data?.ok, 'compra de terreno concluída', buy.data);
  assert(buy.data?.plot?.ownerKind === 'player', 'propriedade gravada no servidor');
  assert(buy.data?.wallet?.blueCoins === 300000 - free.price, 'carteira debitada corretamente');
  results.purchase = { plotId: free.id, price: free.price, transactionId: buy.data?.transactionId };

  // 6. Dupla compra rejeitada
  const again = await api('/api/world/land/buy', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ plotId: free.id }),
  });
  assert(again.status === 409 && again.data?.code === 'plot_taken', 'terreno não pode ser comprado duas vezes', again.data);

  // 7. Construção atómica
  const build = await api('/api/world/land/build', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ plotId: free.id, type: 'restaurant', name: 'Teste Engine V2' }),
  });
  assert(build.status === 200 && build.data?.ok, 'construção concluída', build.data);
  assert(build.data?.building?.type === 'restaurant', 'edifício gravado');
  results.building = build.data?.building?.id;

  // 8. Memória do mundo
  const events = await api('/api/world/events?limit=10');
  const kinds = events.data?.events?.map((e) => e.kind) || [];
  assert(kinds.includes('land_bought'), 'evento de compra registado', kinds);
  assert(kinds.includes('building_built'), 'evento de construção registado', kinds);
  results.events = kinds.slice(0, 5);

  // 9. Estado final reflete propriedade
  const me1 = await api('/api/world/me', { headers: { Authorization: `Bearer ${token}` } });
  assert(me1.data?.plots?.some((p) => p.id === free.id), 'terreno aparece nos bens do jogador');
  results.finalCoins = me1.data?.wallet?.blueCoins;

  // Limpeza do teste
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync('data/world.db');
    db.exec('BEGIN IMMEDIATE');
    db.prepare('UPDATE plots SET owner_id = NULL, owner_kind = ?, building_json = NULL, version = version + 1 WHERE id = ?').run('none', free.id);
    db.prepare('DELETE FROM wallets WHERE user_id = ?').run(reg.data.user.id);
    db.prepare('DELETE FROM land_transactions WHERE buyer_id = ?').run(reg.data.user.id);
    db.prepare('DELETE FROM world_events WHERE actor_id = ?').run(reg.data.user.id);
    db.exec('COMMIT');
    db.close();
    await api('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    console.log('CLEANUP ok');
  } catch (err) {
    console.warn('CLEANUP aviso:', err?.message);
  }
} catch (err) {
  failed = true;
  results.error = err?.message;
  console.error('FATAL', err);
}

console.log(JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
