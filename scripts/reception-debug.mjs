import WebSocket from 'ws';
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
await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('bw-auth-welcome','1'); localStorage.setItem('bw-tutorial-state','{"completed":true}');` }, sessionId);
await send('Page.navigate', { url: APP }, sessionId);
await sleep(15000);
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) return 'EXC: ' + r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || '');
  return r.result?.value;
}
console.log('enter', await ev(`typeof window.__bwEnterInterior`));
await ev(`window.__bwEnterInterior('Banco Teste', { type: 'bank' })`);
await sleep(1500);
console.log('buttons', await ev(`JSON.stringify([...document.querySelectorAll('button')].map(b => b.textContent.trim()).filter(t => /c.mbio|deposit|atendimento/i.test(t)))`));
console.log('click', await ev(`(() => { const b=[...document.querySelectorAll('button')].find(el=>el.textContent.trim().toLowerCase().startsWith('câmbio mt')); if(!b) return 'not found'; b.click(); return 'clicked'; })()`));
await sleep(1000);
console.log('after click text', (await ev(`document.body.innerText`)).slice(0, 1200));
console.log('dispatch', await ev(`window.dispatchEvent(new CustomEvent('bw-open-hud-modal', { detail: 'exchange' })); 'sent'`));
await sleep(1000);
console.log('after dispatch text', (await ev(`document.body.innerText`)).slice(0, 1200));
console.log('modal nodes', await ev(`JSON.stringify([...document.querySelectorAll('[class*="fixed"]')].map(e=>e.className).slice(0,20))`));
await send('Target.closeTarget', { targetId });
ws.close();
