// scripts/public-check.mjs — valida a PWA pública (túnel) com telemóvel e receção.
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';

const APP = process.argv[2] || 'https://somebody-there-desktop-missed.trycloudflare.com';
const OUT = path.resolve('.visual');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ME = 'BW-PUB-' + Math.random().toString(36).slice(2, 7).toUpperCase();
let failures = 0;
const check = (label, ok, extra) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${extra ? ` — ${extra}` : ''}`);
  if (!ok) failures++;
};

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
await send('Page.navigate', { url: APP + '/?phone=friends' }, sessionId);
await sleep(18000);
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return 'EXC: ' + r.exceptionDetails.text;
  return r.result?.value;
}
async function text() {
  return (await ev(`document.body.innerText`)) || '';
}
async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', path.join(OUT, name));
}

const title = await ev(`document.title`);
check('título público', title === 'Blue World — MMO & Mundo Económico e Social', title);
const boot = await text();
check('telemóvel abriu pelo atalho', /BLUE WORLD/.test(boot) && /Amigos/.test(boot));

let connected = false;
for (let i = 0; i < 30; i++) {
  connected = await ev(`document.body.innerText.includes('Ligado ao mundo')`);
  if (connected) break;
  await sleep(600);
}
check('Socket.IO ligado pelo túnel', connected);
await shot('18-publico-telemovel.png');

// Fecha o telemóvel e entra num banco para a receção.
await evaluateSafe(`document.querySelector('button[title="Fechar telemóvel"]')?.click()`);
await sleep(700);
async function evaluateSafe(expr) {
  return ev(`(() => { ${expr}; return true; })()`);
}
const entered = await ev(`(() => { window.__bwEnterInterior?.('Edifício das Nações do Blue World', { type: 'bank', owned: false, plotId: 'bcap-plot-01' }); return typeof window.__bwEnterInterior === 'function'; })()`);
await sleep(1800);
check('ponte de interiores disponível', entered === true);
const reception = (await text()).toLowerCase();
check(
  'receção automática no banco',
  reception.includes('atendimento') && reception.includes('dr. nuno blue')
);
await shot('19-publico-rececao.png');

const errors = await ev(`JSON.stringify(window.__bwErrors || [])`);
console.log('ERRORS', errors);

await send('Target.closeTarget', { targetId });
ws.close();
console.log(failures === 0 ? '\nTudo OK na PWA pública.' : `\n${failures} falha(s).`);
process.exit(failures === 0 ? 0 : 1);
