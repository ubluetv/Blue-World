// scripts/cdp-eval.mjs — avalia uma expressão na primeira página do Chrome CDP.
// Uso: node scripts/cdp-eval.mjs "document.title"
import WebSocket from 'ws';

const CDP = Number(process.env.CDP_PORT || 9222);
const expression = process.argv[2] || 'document.title';
const match = process.env.CDP_URL_MATCH || 'localhost:3100';

const targets = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
const page = targets.find((t) => t.type === 'page' && t.url.includes(match)) || targets.find((t) => t.type === 'page');
if (!page) {
  console.error('sem página disponível');
  process.exit(1);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.once('open', resolve);
  ws.once('error', reject);
});
const id = 1;
const result = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('timeout')), 20000);
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.id !== id) return;
    clearTimeout(timer);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  });
  ws.send(
    JSON.stringify({
      id,
      method: 'Runtime.evaluate',
      params: { expression, returnByValue: true, awaitPromise: true },
    })
  );
});
console.log(JSON.stringify(result.result?.value ?? result, null, 2));
ws.close();
