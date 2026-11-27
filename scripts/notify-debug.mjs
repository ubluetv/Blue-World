import WebSocket from 'ws';
import { io } from 'socket.io-client';
const APP = 'http://localhost:3100';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ME = 'BW-NOTIF-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const FRIEND = 'BW-NOTIF-F-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const version = await (await fetch('http://127.0.0.1:9222/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
const pending = new Map(); let nextId = 0;
function send(method, params = {}, sessionId) { return new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error('timeout ' + method)); } }, 60000); }); }
ws.on('message', (raw) => { const msg = JSON.parse(raw.toString()); if (msg.id && pending.has(msg.id)) { const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result); } });
await new Promise((r) => ws.once('open', r));
const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('bw-auth-welcome','1'); localStorage.setItem('bw-tutorial-state','{"completed":true}'); localStorage.setItem('bw-pwa-install-dismissed', String(Date.now())); localStorage.setItem('bw-guest-citizen-id','${ME}');` }, sessionId);
await send('Page.navigate', { url: APP + '/?phone=messages' }, sessionId);
await sleep(15000);
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId); return r.result?.value; }
for (let i = 0; i < 20; i++) { if (await ev(`document.body.innerText.includes('Ligado ao mundo')`)) break; await sleep(500); }
const friend = io(APP, { transports: ['websocket'], reconnection: false });
await new Promise((r) => friend.once('connect', r));
friend.emit('social:hello', { id: FRIEND, name: 'Rita Notify', citizenId: FRIEND });
await sleep(800);
const sent = new Promise((r) => friend.once('social:dm:sent', r));
friend.emit('social:dm', { to: ME, text: 'Notificação de teste', toName: 'Cidadão' });
await sent;
await sleep(400);
console.log('TOAST?', await ev(`JSON.stringify({ text: document.body.innerText.includes('Notificação de teste'), sender: document.body.innerText.includes('Rita Notify'), html: [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Notificação de teste')).slice(-3).map(d => d.className) })`));
console.log('BODY', (await ev(`document.body.innerText`)).slice(0, 900));
friend.disconnect(); await send('Target.closeTarget', { targetId }); ws.close();
