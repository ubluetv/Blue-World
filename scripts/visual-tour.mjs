// scripts/visual-tour.mjs — inspeção visual do avatar, corrida, cadeiras e ciclo dia/noite.
// Requer Chrome headless com --remote-debugging-port=9222 e o servidor em 3100.
import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';

const CDP = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
const ME = `BW-VIS-${suffix}`;

const results = [];
let failed = 0;
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
}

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
});

await new Promise((resolve, reject) => {
  ws.once('open', resolve);
  ws.once('error', reject);
});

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
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `try {
    localStorage.setItem('bw-auth-welcome', '1');
    localStorage.setItem('bw-tutorial-state', JSON.stringify({ completed: true, step: 0, ts: Date.now() }));
    localStorage.setItem('bw-pwa-install-dismissed', String(Date.now()));
    localStorage.setItem('bw-guest-citizen-id', '${ME}');
  } catch (e) {}`,
}, sessionId);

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

async function mouse(type, x, y, extra = {}) {
  await send('Input.dispatchMouseEvent', { type, x, y, ...extra }, sessionId);
}

async function key(type, code, key, windowsVirtualKeyCode, modifiers = 0) {
  await send(
    'Input.dispatchKeyEvent',
    { type, code, key, windowsVirtualKeyCode, nativeVirtualKeyCode: windowsVirtualKeyCode, modifiers },
    sessionId
  );
}

const text = () => evaluate(`document.body.innerText`);

await send('Page.navigate', { url: APP }, sessionId);
await sleep(16000);

const boot = await evaluate(
  `JSON.stringify({
    title: document.title,
    canvas: !!document.querySelector('canvas'),
    player: window.__bwPlayer || null,
    interior: window.__bwBus?.interior || null,
    clock: document.body.innerText.match(/Dia\\s+(\\d+)\\s*•\\s*(\\d{2}):00h/)?.[0] || '',
    temp: document.body.innerText.match(/-?\\d+°C/)?.[0] || ''
  })`
);
console.log('BOOT', boot);
const bootData = JSON.parse(boot);
check('mundo 3D carregou', bootData.canvas && bootData.title.includes('Blue World'), bootData.title);
check('jogador no mundo', !!bootData.player, bootData.player ? `${bootData.player.x.toFixed(1)},${bootData.player.z.toFixed(1)}` : 'sem debug');
check('relógio do mundo visível', /Dia \d+/.test(bootData.clock), bootData.clock);
check('temperatura visível', /°C/.test(bootData.temp), bootData.temp);
await screenshot('30-mundo-dia.png');

// ——— Aproximar e rodar a câmara para a frente do avatar ———
await mouse('mouseWheel', 640, 460, { deltaY: -600, deltaX: 0 });
await sleep(400);
await mouse('mousePressed', 640, 460, { button: 'left', buttons: 1, clickCount: 1 });
await mouse('mouseMoved', 1090, 460, { button: 'left', buttons: 1 });
await mouse('mouseReleased', 1090, 460, { button: 'left', buttons: 0, clickCount: 1 });
await sleep(450);
const cam = await evaluate(`JSON.stringify(window.__bwCamera || null)`);
console.log('CAMERA', cam);
await screenshot('31-avatar-frente.png');

// ——— Correr ———
await key('keyDown', 'ShiftLeft', 'Shift', 16, 8);
await key('keyDown', 'KeyW', 'w', 87, 8);
await sleep(900);
const running = await evaluate(`JSON.stringify(window.__bwPlayer || null)`);
await screenshot('32-avatar-correr.png');
await key('keyUp', 'KeyW', 'w', 87, 8);
await key('keyUp', 'ShiftLeft', 'Shift', 16, 0);
console.log('RUNNING', running);
check('avatar move-se a correr', !!running && Math.hypot(running.x - bootData.player.x, running.z - bootData.player.z) > 2, running ? `${running.x.toFixed(1)},${running.z.toFixed(1)}` : 'sem debug');

// ——— Entrar em casa e sentar no sofá ———
await evaluate(`window.__bwEnterInterior?.('Casa Visual', { type: 'house', owned: false, plotId: null })`);
await sleep(800);
await evaluate(`window.__bwTeleport?.(494, 505.15)`);
await sleep(900);
const nearSeat = await evaluate(
  `JSON.stringify({ inside: window.__bwBus?.interior?.inside, near: window.__bwBus?.nearSeat || null })`
);
console.log('SEAT', nearSeat);
await key('keyDown', 'KeyF', 'f', 70);
await key('keyUp', 'KeyF', 'f', 70);
await sleep(900);
const seated = await evaluate(`JSON.stringify({ seated: !!window.__bwBus?.seated, seatId: window.__bwBus?.seatId || null })`);
check('sentar na cadeira/sofá', JSON.parse(seated).seated, seated);
await screenshot('33-avatar-sentado.png');
await key('keyDown', 'KeyW', 'w', 87);
await sleep(500);
await key('keyUp', 'KeyW', 'w', 87);
await sleep(400);
const stood = await evaluate(`!!window.__bwBus?.seated`);
check('levantar ao andar', stood === false);
await evaluate(`window.__bwExitInterior?.()`);
await sleep(700);

// ——— Relógio lento: 14 s por hora de jogo ———
const clockBefore = await evaluate(`document.body.innerText.match(/Dia\\s+(\\d+)\\s*•\\s*(\\d{2}):00h/)?.[0] || ''`);
await sleep(16000);
const clockAfter = await evaluate(`document.body.innerText.match(/Dia\\s+(\\d+)\\s*•\\s*(\\d{2}):00h/)?.[0] || ''`);
const hourOf = (s) => Number(s.match(/•\\s*(\\d{2}):/)?.[1] || -1);
const beforeH = hourOf(clockBefore);
const afterH = hourOf(clockAfter);
check('relógio avança devagar (≈1h em 16s)', beforeH >= 0 && afterH >= 0 && afterH - beforeH <= 2, `${clockBefore} → ${clockAfter}`);
await screenshot('34-mundo-mais-tarde.png');

console.log('CONSOLE_ERRORS', JSON.stringify(consoleErrors.slice(0, 8)));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} verificações passaram.`);
process.exit(failed ? 1 : 0);
