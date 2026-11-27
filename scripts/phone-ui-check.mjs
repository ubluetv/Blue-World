// scripts/phone-ui-check.mjs — teste visual/funcional do telemóvel e da receção.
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
const ME = `BW-UI-${suffix}`;
const FRIEND = `BW-UI-FRIEND-${suffix}`;
const FRIEND_NAME = `Rita ${suffix}`;
const MESSAGE = `Mensagem visual ${suffix}`;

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

await send('Page.navigate', { url: `${APP}/?phone=messages` }, sessionId);
await sleep(15000);

const boot = await evaluate(
  `JSON.stringify({
    title: document.title,
    canvas: !!document.querySelector('canvas'),
    guest: localStorage.getItem('bw-guest-citizen-id'),
    phone: document.body.innerText.includes('Mensagens') && document.body.innerText.includes('BLUE WORLD'),
    connected: document.body.innerText.includes('Ligado ao mundo')
  })`
);
console.log('BOOT', boot);
const bootData = JSON.parse(boot);
check('app carregou', bootData.canvas && bootData.title.includes('Blue World'), bootData.title);
check('telemóvel abriu pelo atalho PWA', bootData.phone, bootData.connected ? 'ligado' : 'a ligar');
check('identidade estável', bootData.guest === ME, bootData.guest);

// Espera que o Socket.IO ligue o telemóvel (o join/multiplayer pode demorar).
let connected = false;
for (let i = 0; i < 20; i++) {
  connected = await evaluate(`document.body.innerText.includes('Ligado ao mundo')`);
  if (connected) break;
  await sleep(500);
}
check('telemóvel ligado ao servidor', connected);
await screenshot('10-telemovel-mensagens.png');

// ——— Amigo simulado liga-se ao servidor ———
const friendSocket = io(APP, { transports: ['websocket'], reconnection: false, timeout: 6000 });
await new Promise((resolve, reject) => {
  friendSocket.once('connect', resolve);
  friendSocket.once('connect_error', reject);
});
const friendState = new Promise((resolve) => friendSocket.once('social:state', resolve));
const friendOnline = new Promise((resolve) => friendSocket.once('social:online', resolve));
friendSocket.emit('social:hello', { id: FRIEND, name: FRIEND_NAME, citizenId: FRIEND });
await friendState;
const onlineList = await Promise.race([friendOnline, sleep(2500).then(() => [])]);
check('amigo simulado online', true, FRIEND);
check(
  'jogador visível online para o amigo',
  Array.isArray(onlineList) && onlineList.some((p) => p.id === ME),
  onlineList.map((p) => p.id).join(',')
);

// Pedido de amizade + mensagem
const requestToMe = new Promise((resolve) => friendSocket.once('social:dm:sent', resolve));
friendSocket.emit('social:friend-request', { to: ME, toName: 'Cidadão Blue' });
await sleep(900);

const dmSent = new Promise((resolve) => friendSocket.once('social:dm:sent', resolve));
friendSocket.emit('social:dm', { to: ME, text: MESSAGE, toName: 'Cidadão Blue' });
const sent = await dmSent;
check('mensagem enviada para a app', !!sent?.id, sent?.id);

await sleep(600);
let afterDm = '';
for (let i = 0; i < 10; i++) {
  afterDm = await text();
  if (afterDm.includes(MESSAGE) && afterDm.includes(FRIEND_NAME)) break;
  await sleep(400);
}
check('notificação de mensagem visível', afterDm.includes(MESSAGE) && afterDm.includes(FRIEND_NAME));
await screenshot('11-telemovel-notificacao.png');

// Abrir amigos e aceitar
await clickText('Amigos');
await sleep(900);
const friendsTab = (await text()).toLowerCase();
check('separador de amigos', friendsTab.includes('pedidos de amizade') && friendsTab.includes(FRIEND_NAME.toLowerCase()));
const friendEvent = new Promise((resolve) => friendSocket.once('social:friend', resolve));
const accept = await clickText('Aceitar');
check('botão aceitar clicado', accept);
const acceptedFriend = await Promise.race([friendEvent, sleep(3000).then(() => null)]);
check('pedido aceite e amizade criada', !!acceptedFriend?.friend?.id, acceptedFriend?.friend?.id);
const friendsAfter = (await text()).toLowerCase();
check('amigo aparece na lista', friendsAfter.includes('a minha lista') && friendsAfter.includes(FRIEND_NAME.toLowerCase()));
await screenshot('12-telemovel-amigos.png');

// Abrir conversa e enviar mensagem pelo telemóvel
const openedThread = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find((el) => el.textContent.includes(${JSON.stringify(FRIEND_NAME)}));
  if (!b) return false;
  b.click();
  return true;
})()`);
await sleep(900);
check('conversa aberta', openedThread);
const conversation = await text();
check('histórico da conversa visível', conversation.includes(MESSAGE));
const dmFromMe = new Promise((resolve) => friendSocket.once('social:dm', resolve));
const typed = await evaluate(`(() => {
  const input = document.querySelector('input[placeholder^="Mensagem para"]');
  if (!input) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, 'Resposta do telemóvel ${suffix}');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);
check('campo de resposta encontrado', typed);
await sleep(300);
await evaluate(`document.querySelector('form button[type="submit"]')?.click()`);
const received = await Promise.race([dmFromMe, sleep(2500).then(() => null)]);
check(
  'mensagem enviada pelo telemóvel',
  received?.text === `Resposta do telemóvel ${suffix}`,
  received?.text
);
await screenshot('13-telemovel-conversa.png');

// ——— Chamada recebida ———
const ringing = new Promise((resolve) => friendSocket.once('call:ringing', resolve));
friendSocket.emit('call:invite', { to: ME, toName: 'Cidadão Blue' });
const ring = await Promise.race([ringing, sleep(8000).then(() => null)]);
check('chamada a tocar no telemóvel', !!ring?.callId, ring?.callId);
let callText = '';
for (let i = 0; i < 12; i++) {
  await sleep(300);
  callText = await text();
  if (callText.includes('Chamada recebida') && callText.includes(FRIEND_NAME)) break;
}
check('ecrã de chamada recebida', callText.includes('Chamada recebida') && callText.includes(FRIEND_NAME));
await screenshot('14-chamada-recebida.png');
const rejected = new Promise((resolve) => friendSocket.once('call:rejected', resolve));
await evaluate(`document.querySelector('button[title="Recusar"]')?.click()`);
const rej = await Promise.race([rejected, sleep(2500).then(() => null)]);
check('chamada recusada', !!rej?.callId, rej?.callId);

// ——— Receção ao entrar num banco ———
// Volta ao início do telemóvel e fecha-o para a receção ficar visível.
await evaluate(`document.querySelector('button[title="Voltar"]')?.click()`);
await sleep(500);
await evaluate(`document.querySelector('button[title="Fechar telemóvel"]')?.click()`);
await sleep(700);
const phoneClosed = await evaluate(`!document.querySelector('button[title="Fechar telemóvel"]')`);
check('telemóvel fechado antes da receção', phoneClosed);
const debugBridge = await evaluate(
  `JSON.stringify({ enter: typeof window.__bwEnterInterior, exit: typeof window.__bwExitInterior, bus: !!window.__bwWorldBus })`
);
console.log('DEBUG_BRIDGE', debugBridge);
check('ponte de diagnóstico disponível', JSON.parse(debugBridge).enter === 'function');
await evaluate(`window.__bwEnterInterior?.('Edifício das Nações do Blue World', { type: 'bank', owned: false, plotId: 'bcap-plot-01' })`);
await sleep(1800);
const interiorState = await evaluate(`JSON.stringify(window.__bwWorldBus?.interior || null)`);
console.log('INTERIOR', interiorState);
const reception = (await text()).toLowerCase();
check(
  'atendimento automático ao entrar',
  reception.includes('atendimento') &&
    reception.includes('dr. nuno blue') &&
    reception.includes('edifício das nações do blue world'),
  reception.includes('atendimento') ? 'visível' : 'ausente'
);
check(
  'serviços contextuais do banco',
  reception.includes('câmbio mt→bc') && reception.includes('depositar')
);
check(
  'atalhos de telemóvel na receção',
  reception.includes('mensagens') && reception.includes('chamar') && reception.includes('amigos')
);
await screenshot('15-rececao-banco.png');

// Abrir o câmbio pela receção
const exchangeClicked = await clickText('Câmbio MT→BC');
await sleep(900);
const afterExchange = (await text()).toLowerCase();
check(
  'serviço da receção abre o câmbio',
  exchangeClicked && (afterExchange.includes('câmbio') || afterExchange.includes('mt'))
);
await screenshot('16-rececao-cambio.png');

// Fechar modal e sair do interior
await evaluate(`document.querySelector('[title="Fechar"]')?.click()`);
await evaluate(`window.__bwExitInterior?.()`);
let afterExit = '';
for (let i = 0; i < 12; i++) {
  afterExit = (await text()).toLowerCase();
  if (!afterExit.includes('dr. nuno blue')) break;
  await sleep(250);
}
check('receção desaparece ao sair', !afterExit.includes('dr. nuno blue'));

// ——— PWA ———
const manifest = await evaluate(`fetch('/manifest.json').then(r => r.json())`);
check('manifest PWA', manifest?.name?.includes('Blue World') && manifest?.shortcuts?.length >= 3, manifest?.short_name);
const sw = await evaluate(`fetch('/sw.js?ts=' + Date.now(), { cache: 'no-store' }).then(r => r.text())`);
check('service worker v9', sw.includes("'v9'"));

friendSocket.disconnect();
console.log('CONSOLE_ERRORS', JSON.stringify(consoleErrors.slice(0, 12)));
fs.writeFileSync(
  path.join(OUT, 'phone-report.json'),
  JSON.stringify({ results, consoleErrors }, null, 2)
);

await send('Target.closeTarget', { targetId });
ws.close();
console.log(`\n${results.length - failed}/${results.length} verificações passaram.`);
if (failed > 0) process.exit(1);
