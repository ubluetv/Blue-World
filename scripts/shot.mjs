// scripts/shot.mjs — captura um screenshot da página do jogo aberta no Chrome CDP.
// Uso: node scripts/shot.mjs nome.png [expressao-antes]
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const OUT = process.env.OUT_DIR || path.resolve('.visual');
const name = process.argv[2] || 'shot.png';
const before = process.argv[3] || '';
const match = process.env.CDP_URL_MATCH || 'localhost:3100';

fs.mkdirSync(OUT, { recursive: true });

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes(match));
if (!page) {
  console.error('sem página do jogo');
  process.exit(1);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.once('open', resolve);
  ws.once('error', reject);
});

let nextId = 0;
const pending = new Map();
ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString());
  if (!msg.id || !pending.has(msg.id)) return;
  const { resolve, reject } = pending.get(msg.id);
  pending.delete(msg.id);
  if (msg.error) reject(new Error(msg.error.message));
  else resolve(msg.result);
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`timeout ${method}`));
      }
    }, 30000);
  });
}

if (before) {
  const res = await send('Runtime.evaluate', { expression: before, returnByValue: true, awaitPromise: true });
  console.log('EVAL', JSON.stringify(res.result?.value ?? null));
  await new Promise((r) => setTimeout(r, 2500));
}

const { data } = await send('Page.captureScreenshot', { format: 'png' });
const file = path.join(OUT, name);
fs.writeFileSync(file, Buffer.from(data, 'base64'));
console.log('SCREENSHOT', file);
ws.close();
