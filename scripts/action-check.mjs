/**
 * action-check.mjs — verificação das novas ações:
 *   • roubo de carro estacionado + perseguição policial
 *   • atendente aproxima-se e responde ao pensamento escrito
 *
 * Uso: node scripts/action-check.mjs
 */
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
const pending = new Map();
const errors = [];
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
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 400));
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    errors.push(String(msg.params.entry.text).slice(0, 400));
  }
});

await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Log.enable', {}, sessionId);
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `try {
    localStorage.setItem('bw-auth-welcome', '1');
    localStorage.setItem('bw-tutorial-state', JSON.stringify({ completed: true, step: 0, ts: Date.now() }));
  } catch (e) {}`,
}, sessionId);
await send('Page.navigate', { url: APP }, sessionId);

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  return res.result?.value;
}
async function waitFor(expression, label, timeout = 40000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const v = await evaluate(expression);
    if (v) return v;
    await sleep(700);
  }
  throw new Error(`timeout: ${label}`);
}
async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', name);
}

const results = {};
let failed = false;
try {
  await waitFor('typeof window.__bwStealCar === "function"', 'debug bridges');
  await waitFor('window.__bwWorldBus.cars.length > 0', 'carros');

  const cars = await evaluate('JSON.stringify(window.__bwWorldBus.cars.map((c,i)=>({i, parked:c.parked, x:c.x, z:c.z})))');
  results.carCount = JSON.parse(cars).length;
  const parked = JSON.parse(cars).filter((c) => c.parked);
  results.parkedCount = parked.length;
  console.log('PASS', `carros: ${results.carCount}, estacionados: ${results.parkedCount}`);

  if (parked.length === 0) throw new Error('sem carros estacionados');
  const target = parked[0];

  // Teleporta para perto do carro estacionado
  await evaluate(`window.__bwTeleport(${target.x - 2}, ${target.z - 2}); true`);
  const near = await waitFor(
    'window.__bwWorldBus.nearestCar && window.__bwWorldBus.nearestCar.parked && JSON.stringify(window.__bwWorldBus.nearestCar)',
    'carro estacionado próximo'
  );
  results.nearest = JSON.parse(near);

  // Clica no botão "Roubar carro"
  const clicked = await evaluate(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Roubar carro'));
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  if (!clicked) throw new Error('botão Roubar carro não encontrado');
  console.log('PASS', 'botão Roubar carro clicado');

  const chase = await waitFor(
    'window.__bwWorldBus.driving && window.__bwWorldBus.police.active && JSON.stringify(window.__bwWorldBus.police)',
    'perseguição ativa'
  );
  results.chaseStart = JSON.parse(chase);
  const stolen = await evaluate('window.__bwWorldBus.cars.some(c => c.stolen)');
  console.log('PASS', 'carro marcado como roubado:', stolen);

  await sleep(2500);
  const chaseAfter = await evaluate('JSON.stringify(window.__bwWorldBus.police)');
  results.chaseAfter = JSON.parse(chaseAfter);
  await screenshot('action-01-chase.png');

  // Termina a perseguição para o teste seguinte
  await evaluate('window.__bwWorldBus.driving = false; window.__bwWorldBus.police.active = false; true');

  // Vai à igreja, entra e fala com o atendente
  await evaluate('window.__bwTeleport(57,-46); true');
  await waitFor('window.__bwWorldBus.nearestBuilding && window.__bwWorldBus.nearestBuilding.type === "church"', 'igreja');
  await evaluate("window.__bwEnterInterior('Igreja da Luz Divina', { type: 'church', plotId: 'bc-plot-09' }); true");
  await waitFor('window.__bwWorldBus.interior.inside', 'interior');
  await waitFor('window.__bwWorldBus.receptionApproach', 'atendente a aproximar-se');
  console.log('PASS', 'atendente aproxima-se do jogador');

  // Abre o painel de conversa e escreve
  const talkClicked = await evaluate(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Falar');
    if (!btn) return false;
    btn.click();
    return true;
  })()`);
  if (!talkClicked) throw new Error('botão Falar não encontrado');
  await sleep(500);

  const typed = await evaluate(`(() => {
    const ta = document.querySelector('textarea');
    if (!ta) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Quanto custa o jantar?');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  if (!typed) throw new Error('textarea não encontrado');
  console.log('PASS', 'pensamento escrito');

  await sleep(300);
  await evaluate(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.title === 'Enviar pensamento');
    if (!btn) return false;
    btn.click();
    return true;
  })()`);

  const answer = await waitFor('window.__bwWorldBus.reception.answer && JSON.stringify(window.__bwWorldBus.reception)', 'resposta do atendente');
  results.reception = JSON.parse(answer);
  console.log('PASS', 'atendente respondeu:', results.reception.answer);
  await screenshot('action-02-reception.png');
} catch (err) {
  failed = true;
  results.error = String(err);
  console.error('FAIL', err);
}

results.consoleErrors = errors.slice(0, 8);
console.log(JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(OUT, 'action-report.json'), JSON.stringify(results, null, 2));
await send('Target.closeTarget', { targetId });
ws.close();
process.exit(failed ? 1 : 0);
