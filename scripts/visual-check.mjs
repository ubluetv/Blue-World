/**
 * Verificação visual automática (Chrome DevTools Protocol).
 * Uso: node scripts/visual-check.mjs
 * Requer Chrome com --remote-debugging-port=9222.
 */
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function browserWsUrl() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  const data = await res.json();
  return data.webSocketDebuggerUrl;
}

const wsUrl = await browserWsUrl();
const ws = new WebSocket(wsUrl);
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
      msg.params.args
        .map((a) => a.value ?? a.description ?? a.type)
        .join(' ')
        .slice(0, 500)
    );
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(String(msg.params.entry.text).slice(0, 500));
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

// Evita o convite de conta e o tutorial durante a captura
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
await sleep(14000);

async function evaluate(expression) {
  const res = await send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  return res.result?.value;
}

async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', file);
}

async function key(code, down) {
  const map = {
    KeyW: { key: 'w', vk: 87 },
    KeyA: { key: 'a', vk: 65 },
    KeyD: { key: 'd', vk: 68 },
    KeyS: { key: 's', vk: 83 },
  };
  const k = map[code];
  await send(
    'Input.dispatchKeyEvent',
    {
      type: down ? 'keyDown' : 'keyUp',
      code,
      key: k.key,
      windowsVirtualKeyCode: k.vk,
      nativeVirtualKeyCode: k.vk,
    },
    sessionId
  );
}

const initial = await evaluate(
  `JSON.stringify({ title: document.title, player: window.__bwPlayer || null, camera: window.__bwCamera || null, canvas: !!document.querySelector('canvas') })`
);
console.log('INITIAL', initial);
await screenshot('01-spawn.png');

await key('KeyW', true);
await sleep(1800);
await key('KeyW', false);
await sleep(500);
const afterWalk = await evaluate(`JSON.stringify({ player: window.__bwPlayer || null, camera: window.__bwCamera || null })`);
console.log('AFTER_WALK', afterWalk);
await screenshot('02-walk.png');

await key('KeyA', true);
await sleep(1100);
await key('KeyA', false);
await sleep(1200);
const afterTurn = await evaluate(`JSON.stringify({ player: window.__bwPlayer || null, camera: window.__bwCamera || null })`);
console.log('AFTER_TURN', afterTurn);
await screenshot('03-turn.png');

await key('KeyW', true);
await sleep(1200);
await key('KeyW', false);
await sleep(300);
await screenshot('04-walk-turned.png');

console.log('CONSOLE_ERRORS', JSON.stringify(consoleErrors.slice(0, 20)));

fs.writeFileSync(
  path.join(OUT, 'report.json'),
  JSON.stringify({ initial, afterWalk, afterTurn, consoleErrors }, null, 2)
);

await send('Target.closeTarget', { targetId });
ws.close();
