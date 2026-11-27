// scripts/exit-debug.mjs — confirma o que resta no ecrã após sair do interior.
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';

const APP = 'http://localhost:3100';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch('http://127.0.0.1:9222/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
const pending = new Map();
let nextId = 0;
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 60000);
  });
}
ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString());
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
});
await new Promise((r) => ws.once('open', r));
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `localStorage.setItem('bw-auth-welcome','1'); localStorage.setItem('bw-tutorial-state','{"completed":true}'); localStorage.setItem('bw-pwa-install-dismissed', String(Date.now()));`,
}, sessionId);
await send('Page.navigate', { url: APP }, sessionId);
await sleep(15000);
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  fs.writeFileSync(path.join('.visual', name), Buffer.from(data, 'base64'));
}
await ev(`window.__bwEnterInterior?.('Edifício das Nações do Blue World', { type: 'bank' })`);
await sleep(1500);
console.log('INSIDE', (await ev(`document.body.innerText`)).slice(-800));
await ev(`window.__bwExitInterior?.()`);
await sleep(2000);
console.log('AFTER EXIT', (await ev(`document.body.innerText`)).slice(-800));
await shot('20-apos-sair.png');
await send('Target.closeTarget', { targetId });
ws.close();
