// scripts/multiplayer-check.mjs — confirma que outro cidadão aparece no mundo 3D.
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import { io } from 'socket.io-client';

const APP = 'http://localhost:3100';
const OUT = path.resolve('.visual');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ME = 'BW-MMO-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const FRIEND = 'BW-MMO-F-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const FRIEND_NAME = 'Rita MMO';

const version = await (await fetch('http://127.0.0.1:9222/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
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
        reject(new Error('timeout ' + method));
      }
    }, 60000);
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
await send(
  'Page.addScriptToEvaluateOnNewDocument',
  {
    source: `localStorage.setItem('bw-auth-welcome','1'); localStorage.setItem('bw-tutorial-state','{"completed":true}'); localStorage.setItem('bw-pwa-install-dismissed', String(Date.now())); localStorage.setItem('bw-guest-citizen-id','${ME}');`,
  },
  sessionId
);
await send('Page.navigate', { url: APP }, sessionId);
await sleep(15000);
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.value;
}
for (let i = 0; i < 20; i++) {
  if (await ev(`typeof window.__bwRemotePlayers === 'object'`)) break;
  await sleep(500);
}

const friend = io(APP, { transports: ['websocket'], reconnection: false });
await new Promise((r) => friend.once('connect', r));
friend.emit('join', { playerId: FRIEND, name: FRIEND_NAME, cityId: 'blue-city', x: 4, z: 688 });
await sleep(700);
friend.emit('move', { playerId: FRIEND, x: 4, z: 688, rot: 0, mode: 'walk' });
await sleep(1800);

const seen = await ev(`JSON.stringify(window.__bwRemotePlayers.getAll())`);
const players = JSON.parse(seen || '[]');
const found = players.find((p) => p.id === FRIEND);
console.log('REMOTE', seen);
console.log(found ? 'PASS  outro cidadão visível no mundo' : 'FAIL  outro cidadão não apareceu');
if (found) {
  console.log(
    Math.abs(found.x - 4) < 1 && Math.abs(found.z - 688) < 1
      ? 'PASS  posição sincronizada'
      : `FAIL  posição inesperada (${found.x}, ${found.z})`
  );
}
const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
fs.writeFileSync(path.join(OUT, '17-multiplayer.png'), Buffer.from(data, 'base64'));

friend.disconnect();
await sleep(1200);
const after = JSON.parse((await ev(`JSON.stringify(window.__bwRemotePlayers.getAll())`)) || '[]');
console.log(!after.some((p) => p.id === FRIEND) ? 'PASS  jogador removido ao sair' : 'FAIL  jogador ficou no mundo');

await send('Target.closeTarget', { targetId });
ws.close();
