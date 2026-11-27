/**
 * Verificação do modal de conta (email + Google).
 * Uso: node scripts/auth-check.mjs
 */
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
const { webSocketDebuggerUrl } = await res.json();
const ws = new WebSocket(webSocketDebuggerUrl);
const pending = new Map();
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
  try { msg = JSON.parse(raw.toString()); } catch { return; }
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
    else resolve(msg.result);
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

// Primeira visita: o convite de conta deve abrir sozinho
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `try {
    localStorage.removeItem('bw-auth-welcome');
    localStorage.setItem('bw-tutorial-state', JSON.stringify({ completed: true, step: 0, ts: Date.now() }));
  } catch (e) {}`,
}, sessionId);

await send('Page.navigate', { url: APP }, sessionId);
await sleep(16000);

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
}

const state = await evaluate(`JSON.stringify({
  modal: !!Array.from(document.querySelectorAll('h3,h2,div')).find(el => /A sua conta Blue World/i.test(el.textContent || '')),
  googleBtn: !!Array.from(document.querySelectorAll('button')).find(b => /Google/i.test(b.textContent || '')),
  emailTab: !!Array.from(document.querySelectorAll('button')).find(b => /Email/i.test(b.textContent || '')),
  registerTab: !!Array.from(document.querySelectorAll('button')).find(b => /Criar conta/i.test(b.textContent || '')),
  bodyText: (document.body.innerText || '').slice(0, 400)
})`);
console.log('AUTH_MODAL', state);

const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
const file = path.join(OUT, '05-auth.png');
fs.writeFileSync(file, Buffer.from(data, 'base64'));
console.log('SCREENSHOT', file);

await send('Target.closeTarget', { targetId });
ws.close();
