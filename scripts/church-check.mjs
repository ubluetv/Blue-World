/**
 * church-check.mjs — verificação automática da Igreja da Luz Divina.
 *
 * Testa no browser real (Chrome CDP):
 *  1. Teleporte para a frente da igreja e deteção do edifício
 *  2. Entrada no interior
 *  3. Sermão automático (estado + legendas)
 *  4. Sentar num banco
 *  5. Capturas de ecrã para inspeção visual
 *
 * Uso: node scripts/church-check.mjs
 * Requer Chrome com --remote-debugging-port=9222 e o servidor em localhost:3100.
 */
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
const pending = new Map();
const consoleErrors = [];
let nextId = 0;

function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`timeout ${method}`));
      }
    }, 30000);
  });
}

ws.on('message', (raw) => {
  let msg;
  try {
    msg = JSON.parse(raw.toString());
  } catch {
    return;
  }
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(
      msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 400)
    );
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(String(msg.params.entry.text).slice(0, 400));
  }
});

await new Promise((resolve, reject) => {
  ws.once('open', resolve);
  ws.once('error', reject);
});

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Log.enable', {}, sessionId);
await send(
  'Page.addScriptToEvaluateOnNewDocument',
  {
    source: `try {
      localStorage.setItem('bw-auth-welcome', '1');
      localStorage.setItem('bw-tutorial-state', JSON.stringify({ completed: true, step: 0, ts: Date.now() }));
    } catch (e) {}`,
  },
  sessionId
);
await send('Page.navigate', { url: APP }, sessionId);

async function evaluate(expression) {
  const res = await send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  return res.result?.value;
}

async function waitFor(expression, label, timeout = 40000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await evaluate(expression);
    if (value) return value;
    await sleep(700);
  }
  throw new Error(`timeout à espera de: ${label}`);
}

async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', file);
}

const results = {};
let failed = false;

try {
  await waitFor('typeof window.__bwTeleport === "function"', 'motor 3D');
  await waitFor('!!window.__bwPlayer', 'jogador');
  await sleep(1500);

  // 1. Igreja detetada
  await evaluate('window.__bwTeleport(57,-46); true');
  const near = await waitFor(
    'window.__bwWorldBus.nearestBuilding && window.__bwWorldBus.nearestBuilding.type === "church" && JSON.stringify(window.__bwWorldBus.nearestBuilding)',
    'igreja próxima'
  );
  results.nearest = JSON.parse(near);
  await sleep(1200);
  await screenshot('church-01-exterior.png');

  // 2. Entrar
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true})); true"
  );
  const interior = await waitFor(
    'window.__bwWorldBus.interior.inside && JSON.stringify(window.__bwWorldBus.interior)',
    'interior'
  );
  results.interior = JSON.parse(interior);
  if (results.interior.type !== 'church') throw new Error('interior errado: ' + interior);

  // 3. Sermão automático
  const sermon = await waitFor(
    'window.__bwChurchSermon && window.__bwChurchSermon.getSnapshot().active && JSON.stringify(window.__bwChurchSermon.getSnapshot())',
    'sermão ativo'
  );
  results.sermon = JSON.parse(sermon);
  if (!results.sermon.subtitle) throw new Error('sermão sem legendas');
  await sleep(2200);
  await screenshot('church-02-sermon.png');

  // 4. Sentar num banco
  await evaluate('window.__bwTeleport(496,503); true');
  await waitFor('window.__bwWorldBus.nearSeat && window.__bwWorldBus.nearSeat.id.startsWith("igreja-banco")', 'banco próximo');
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',key:'f',bubbles:true})); true"
  );
  const seated = await waitFor('window.__bwWorldBus.seated && window.__bwWorldBus.seatId', 'sentado');
  results.seatId = seated;
  await sleep(1800);
  await screenshot('church-03-seated.png');

  // 5. Levantar
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',key:'f',bubbles:true})); true"
  );
  await waitFor('!window.__bwWorldBus.seated', 'levantar');
  results.stoodUp = true;

  // 6. Sair para a rua
  await evaluate('window.__bwTeleport(500,509); true');
  await waitFor('window.__bwWorldBus.nearExit', 'porta de saída');
  await evaluate(
    "window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',bubbles:true})); true"
  );
  await waitFor('!window.__bwWorldBus.interior.inside', 'saída');
  results.exit = true;
  await waitFor('!window.__bwChurchSermon.getSnapshot().active', 'sermão parado');
  results.sermonStopped = true;
} catch (err) {
  failed = true;
  results.error = String(err);
}

results.consoleErrors = consoleErrors.slice(0, 12);
console.log(JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(OUT, 'church-report.json'), JSON.stringify(results, null, 2));

await send('Target.closeTarget', { targetId });
ws.close();
process.exit(failed ? 1 : 0);
