// scripts/phone-apps-check.mjs — teste das novas apps do telemóvel:
// Início, Navegador, Blue Store, Descobrir (videochamada) e Personagem.
// Requer Chrome headless com --remote-debugging-port=9222 e o servidor em 3100.
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import { io } from 'socket.io-client';

const CDP = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
const ME = `BW-APP-${suffix}`;
const FRIEND = `BW-APP-FRIEND-${suffix}`;
const FRIEND_NAME = `Marta ${suffix}`;

const results = [];
let failed = 0;
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
}

// ——— CDP ———
const version = await (await fetch(`http://127.0.0.1:${CDP}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
const pending = new Map();
let nextId = 0;
const consoleErrors = [];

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
    }, 60000);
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

// Fecha separadores antigos de testes para não deixar cidadãos “fantasma” online.
const { targetInfos } = await send('Target.getTargets');
for (const target of targetInfos) {
  if (target.type === 'page' && target.url.includes(APP)) {
    await send('Target.closeTarget', { targetId: target.id }).catch(() => {});
  }
}

const { browserContextId } = await send('Target.createBrowserContext');
const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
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
      localStorage.setItem('bw-pwa-install-dismissed', String(Date.now()));
      localStorage.setItem('bw-guest-citizen-id', '${ME}');
      localStorage.removeItem('bw-store-installed');
      localStorage.removeItem('bw-character');
    } catch (e) {}`,
  },
  sessionId
);

async function evaluate(expression) {
  const res = await send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId
  );
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result?.value;
}

async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', file);
}

const text = () => evaluate(`document.body.innerText`);
const clickText = (label) =>
  evaluate(`(() => {
    const needle = ${JSON.stringify(label)}.toLowerCase();
    const b = [...document.querySelectorAll('button')].find((el) => el.textContent.trim().toLowerCase().includes(needle));
    if (!b) return false;
    b.click();
    return true;
  })()`);
const clickPhoneText = (label) =>
  evaluate(`(() => {
    const needle = ${JSON.stringify(label)}.toLowerCase();
    const root = document.querySelector('button[title="Fechar telemóvel"]')?.closest('div.fixed');
    if (!root) return false;
    const b = [...root.querySelectorAll('button')].find((el) => el.textContent.trim().toLowerCase().includes(needle));
    if (!b) return false;
    b.click();
    return true;
  })()`);
const clickExactText = (label) =>
  evaluate(`(() => {
    const needle = ${JSON.stringify(label)}.toLowerCase();
    const root = document.querySelector('button[title="Fechar telemóvel"]')?.closest('div.fixed');
    if (!root) return false;
    const b = [...root.querySelectorAll('button')].find((el) => el.textContent.trim().toLowerCase() === needle);
    if (!b) return false;
    b.click();
    return true;
  })()`);
const clickTitle = (title) =>
  evaluate(`(() => {
    const b = document.querySelector(${JSON.stringify(`button[title="${title}"]`)});
    if (!b) return false;
    b.click();
    return true;
  })()`);

async function waitFor(predicate, timeout = 6000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await predicate()) return true;
    await sleep(250);
  }
  return false;
}

await send('Page.navigate', { url: `${APP}/?phone=home` }, sessionId);
await sleep(15000);

const boot = await evaluate(
  `JSON.stringify({
    title: document.title,
    canvas: !!document.querySelector('canvas'),
    guest: localStorage.getItem('bw-guest-citizen-id'),
    phone: document.body.innerText.toLowerCase().includes('bem-vindo de volta')
  })`
);
console.log('BOOT', boot);
const bootData = JSON.parse(boot);
check('app carregou com canvas', bootData.canvas && bootData.title.includes('Blue World'), bootData.title);
check('telemóvel abriu no Início', bootData.phone);
check('identidade de teste', bootData.guest === ME, bootData.guest);
check(
  'atalhos do Início visíveis',
  (await text()).includes('Navegar na internet') &&
    (await text()).includes('Blue Store') &&
    (await text()).includes('Personagem')
);
await screenshot('20-telemovel-inicio.png');

// ——— Navegador ———
await clickPhoneText('Navegador');
await sleep(700);
let browserText = await text();
check('navegador abriu', browserText.includes('Abrir fora') && browserText.includes('Alguns sites bloqueiam'));
const iframeInfo = await evaluate(
  `JSON.stringify({ src: document.querySelector('iframe[title="Navegador Blue World"]')?.src || '', hasInput: !!document.querySelector('input[inputmode="url"]') })`
);
const iframeData = JSON.parse(iframeInfo);
check('iframe do navegador presente', iframeData.src.includes('example.com') && iframeData.hasInput, iframeData.src);
await evaluate(`(() => {
  const input = document.querySelector('input[inputmode="url"]');
  if (!input) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'example.org');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.closest('form')?.requestSubmit();
  return true;
})()`);
await sleep(900);
const newSrc = await evaluate(`document.querySelector('iframe[title="Navegador Blue World"]')?.src || ''`);
check('navegador navega para novo endereço', newSrc.includes('example.org'), newSrc);
await screenshot('21-telemovel-navegador.png');

// ——— Blue Store ———
await clickExactText('Loja');
await sleep(600);
const storeText = await text();
check('Blue Store abriu', storeText.includes('Blue Store') && storeText.includes('Instalar'));
const installClicked = await clickPhoneText('Instalar');
check('botão instalar clicado', installClicked);
await sleep(500);
const installedState = await evaluate(
  `JSON.stringify({ store: JSON.parse(localStorage.getItem('bw-store-installed') || '[]'), remove: document.body.innerText.includes('Remover') })`
);
const installedData = JSON.parse(installedState);
check('app instalada e botão muda', installedData.store.length > 0 && installedData.remove, installedData.store.join(','));
await screenshot('22-telemovel-loja.png');

await clickExactText('Início');
await sleep(500);
const homeAfterInstall = (await text()).toLowerCase();
check('app instalada aparece no Início', homeAfterInstall.includes('instaladas no telemóvel'));

// ——— Descobrir + videochamada ———
const friendSocket = io(APP, { transports: ['websocket'], reconnection: false, timeout: 6000 });
await new Promise((resolve, reject) => {
  friendSocket.once('connect', resolve);
  friendSocket.once('connect_error', reject);
});
const friendState = new Promise((resolve) => friendSocket.once('social:state', resolve));
friendSocket.emit('social:hello', { id: FRIEND, name: FRIEND_NAME, citizenId: FRIEND });
await friendState;
await sleep(900);

await clickExactText('Descobrir');
await sleep(700);
let discoverText = await text();
check('descobrir abriu', discoverText.includes('Conhece pessoas reais') && discoverText.includes('Videochamadas'));
const friendVisible = await waitFor(async () => (await text()).includes(FRIEND_NAME), 8000);
check('cidadão online aparece para descobrir', friendVisible, FRIEND_NAME);
await screenshot('23-telemovel-descobrir.png');

const incoming = new Promise((resolve) => friendSocket.once('call:incoming', resolve));
const videoClicked = await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button[title="Videochamada"]')].find((b) =>
    b.closest('div.rounded-2xl')?.textContent.includes(${JSON.stringify(FRIEND_NAME)})
  );
  if (!btn) return false;
  btn.click();
  return true;
})()`);
check('botão de videochamada clicado', videoClicked);
const incomingCall = await Promise.race([incoming, sleep(6000).then(() => null)]);
check('amigo recebe videochamada', !!incomingCall?.callId && incomingCall?.video === true, incomingCall?.callId);
const overlayVideo = await waitFor(
  async () => (await text()).includes('Videochamada') && (await text()).includes('A chamar'),
  6000
);
check('ecrã de videochamada a chamar', overlayVideo);
await screenshot('24-telemovel-videochamada.png');

// O amigo aceita; a chamada fica a ligar (o socket de teste não faz WebRTC).
friendSocket.emit('call:accept', { callId: incomingCall?.callId });
await sleep(1200);
check('videochamada aceite mostra a ligar', (await text()).includes('A ligar'));
const localVideoOk = await waitFor(async () => {
  const raw = await evaluate(`(() => {
    const videos = [...document.querySelectorAll('video')];
    return JSON.stringify({ count: videos.length, localHasCamera: videos.some((v) => v.srcObject && v.srcObject.getVideoTracks().length > 0) });
  })()`);
  const data = JSON.parse(raw);
  return data.count >= 2 && data.localHasCamera;
}, 6000);
const localVideo = await evaluate(`(() => {
  const videos = [...document.querySelectorAll('video')];
  return JSON.stringify({ count: videos.length, localHasCamera: videos.some((v) => v.srcObject && v.srcObject.getVideoTracks().length > 0) });
})()`);
check('vídeo local da câmara presente', localVideoOk, localVideo);
await screenshot('24b-telemovel-videochamada-aceite.png');
const endClicked = await clickTitle('Terminar');
check('botão terminar clicado', endClicked);
await sleep(600);
await screenshot('25-telemovel-chamada-terminada.png');
friendSocket.disconnect();

// ——— Personagem ———
await clickExactText('Início');
await sleep(500);
await clickPhoneText('Personagem');
await sleep(700);
let charText = (await text()).toLowerCase();
check('editor de personagem abriu', charText.includes('character forge') && charText.includes('guardar visual'));
const faceBefore = await evaluate(`document.body.innerText.match(/Rosto ([a-z0-9]+)/i)?.[1] || ''`);
await clickPhoneText('Gerar novo rosto');
await sleep(500);
const faceAfter = await evaluate(`document.body.innerText.match(/Rosto ([a-z0-9]+)/i)?.[1] || ''`);
check('gerar novo rosto muda o rosto', !!faceBefore && !!faceAfter && faceBefore !== faceAfter, `${faceBefore} → ${faceAfter}`);
await clickPhoneText('Afro');
await sleep(300);
const saveClicked = await clickPhoneText('Guardar visual');
check('guardar visual clicado', saveClicked);
await sleep(600);
const savedCharacter = await evaluate(`localStorage.getItem('bw-character') || ''`);
let savedData = null;
try {
  savedData = JSON.parse(savedCharacter);
} catch {}
check(
  'visual guardado com a identidade do jogador',
  !!savedData && savedData.seed === ME && savedData.hairStyle === 'afro',
  savedData ? `${savedData.seed}/${savedData.hairStyle}` : 'sem dados'
);
check('aviso de visual guardado visível', (await text()).includes('Visual guardado'));
await screenshot('26-telemovel-personagem.png');

console.log('CONSOLE_ERRORS', JSON.stringify(consoleErrors.slice(0, 8)));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} verificações passaram.`);
process.exit(failed ? 1 : 0);
