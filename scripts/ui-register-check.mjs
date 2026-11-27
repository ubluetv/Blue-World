/**
 * Teste ponta-a-ponta do registo por email na interface.
 * Uso: node scripts/ui-register-check.mjs
 */
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const APP = process.env.APP_URL || 'http://localhost:3100';
const OUT = process.env.OUT_DIR || path.resolve('.visual');
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const email = `ui-${Date.now().toString(36)}@example.com`;
const password = 'Teste12345!';
const name = 'Ana Blue UI';

const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
const { webSocketDebuggerUrl } = await res.json();
const ws = new WebSocket(webSocketDebuggerUrl);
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
    errors.push(msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 300));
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

await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `try {
    if (!localStorage.getItem('bw-ui-test-init')) {
      localStorage.setItem('bw-ui-test-init', '1');
      localStorage.removeItem('bw-auth-token');
      localStorage.removeItem('bw-auth-welcome');
    }
    localStorage.setItem('bw-tutorial-state', JSON.stringify({ completed: true, step: 0, ts: Date.now() }));
  } catch (e) {}`,
}, sessionId);

await send('Page.navigate', { url: APP }, sessionId);
await sleep(16000);

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || 'eval error');
  return r.result?.value;
}

async function screenshot(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  console.log('SCREENSHOT', path.join(OUT, file));
}

const opened = await evaluate(`!!Array.from(document.querySelectorAll('button')).find(b => (b.textContent||'').trim() === 'Criar conta')`);
console.log('MODAL_ABERTO', opened);

const clicked = await evaluate(`(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent||'').trim() === 'Criar conta');
  if (!btn) return false;
  btn.click();
  return true;
})()`);
console.log('TAB_REGISTO', clicked);
await sleep(600);

const filled = await evaluate(`(() => {
  const setVal = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const inputs = Array.from(document.querySelectorAll('input'));
  if (inputs.length < 3) return { ok: false, count: inputs.length };
  setVal(inputs[0], ${JSON.stringify(name)});
  setVal(inputs[1], ${JSON.stringify(email)});
  setVal(inputs[2], ${JSON.stringify(password)});
  return { ok: true, count: inputs.length };
})()`);
console.log('CAMPOS', JSON.stringify(filled));
await sleep(400);

const submitted = await evaluate(`(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => /Criar conta grátis/.test(b.textContent||''));
  if (!btn || btn.disabled) return { ok: false, disabled: btn ? btn.disabled : null };
  btn.click();
  return { ok: true };
})()`);
console.log('SUBMIT', JSON.stringify(submitted));
await sleep(6000);

const after = await evaluate(`JSON.stringify({
  token: (localStorage.getItem('bw-auth-token') || '').slice(0, 12),
  bemVindo: /Bem-vindo/i.test(document.body.innerText || ''),
  citizen: (document.body.innerText || '').match(/Cidadão\\s+(BW-[A-Z0-9-]+)/)?.[1] || null,
  entrarChip: !!Array.from(document.querySelectorAll('button')).find(b => (b.textContent||'').trim() === 'Entrar'),
  modalAberto: /Entra no Blue World|A tua conta Blue World/i.test(document.body.innerText || '')
})`);
console.log('DEPOIS_REGISTO', after);
await screenshot('06-registo-ok.png');

// Recarregar para confirmar restauro de sessão
await send('Page.reload', {}, sessionId);
await sleep(14000);
const reloaded = await evaluate(`JSON.stringify({
  token: (localStorage.getItem('bw-auth-token') || '').slice(0, 12),
  entrarChip: !!Array.from(document.querySelectorAll('button')).find(b => (b.textContent||'').trim() === 'Entrar'),
  saudacao: /Bem-vindo|Olá,/i.test(document.body.innerText || '')
})`);
console.log('APOS_RECARREGAR', reloaded);
await screenshot('07-sessao-restaurada.png');

console.log('ERROS_CONSOLA', JSON.stringify(errors.slice(0, 10)));

await send('Target.closeTarget', { targetId });
ws.close();
