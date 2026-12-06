/**
 * prod-smoke.mjs — Smoke test ao deploy de produção (Render).
 *
 * Arranca Chrome headless com resolução direta do IP (contorna DNS local),
 * abre https://blue-world.onrender.com, recolhe erros de consola e uma captura.
 *
 * Uso: node scripts/prod-smoke.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CDP_PORT = Number(process.env.CDP_PORT || 9223);
const APP = process.env.APP_URL || 'https://blue-world.onrender.com';
const HOST = process.env.APP_HOST || 'blue-world.onrender.com';
const IP = process.env.APP_IP || '216.24.57.16';
const OUT = path.resolve(process.env.OUT_DIR || '.visual');
const PROFILE = path.resolve('.chrome-prod-smoke');

fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(PROFILE, { recursive: true, force: true });
for (const f of fs.readdirSync(OUT)) {
  if (f.startsWith('prod-')) fs.rmSync(path.join(OUT, f), { force: true });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-background-networking',
  '--window-size=1440,900',
  `--host-resolver-rules=MAP ${HOST} ${IP}`,
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  'about:blank',
], { stdio: 'ignore' });

let ws;
let nextId = 0;
const pending = new Map();
const consoleErrors = [];
const exceptions = [];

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

async function waitForCdp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('CDP não arrancou');
}

const report = { app: APP, ok: false, title: '', url: '', canvas: 0, texts: [], errors: [], exceptions: [], timings: {} };

try {
  const version = await waitForCdp();
  ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      exceptions.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'exception');
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrors.push((msg.params.args || []).map(a => a.value ?? a.description ?? '').join(' ').slice(0, 400));
    }
    if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
      const e = msg.params.entry;
      if (e.source !== 'network' || (e.url || '').includes(HOST)) {
        consoleErrors.push(`${e.source}: ${e.text}`.slice(0, 400));
      }
    }
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);

  await s('Page.enable');
  await s('Runtime.enable');
  await s('Log.enable');
  await s('Network.enable');

  const t0 = Date.now();

  // O Render pode mostrar a página de cold start; tenta até a app real carregar.
  async function navigateAndWait(url) {
    const loadPromise = new Promise((resolve) => {
      const onMsg = (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.method === 'Page.loadEventFired') {
          ws.off('message', onMsg);
          resolve(true);
        }
      };
      ws.on('message', onMsg);
      setTimeout(() => { ws.off('message', onMsg); resolve(false); }, 120000);
    });
    await s('Page.navigate', { url });
    return loadPromise;
  }

  let attempts = 0;
  let loaded = false;
  for (; attempts < 8; attempts++) {
    loaded = await navigateAndWait(APP);
    await sleep(4000);
    const titleRes = await s('Runtime.evaluate', { expression: 'document.title', returnByValue: true });
    const title = titleRes.result?.value || '';
    if (!/Render|Application loading|SERVICE WAKING/i.test(title)) break;
    await sleep(12000);
  }
  report.timings.wakeAttempts = attempts + 1;
  report.timings.loadMs = Date.now() - t0;
  report.timings.loadEvent = loaded;

  // Dá tempo ao React/R3F para arrancar (a rede pode estar lenta).
  let booted = false;
  let bootInfo = {};
  for (let i = 0; i < 50; i++) {
    const bootRes = await s('Runtime.evaluate', {
      expression: `(() => ({
        canvas: document.querySelectorAll('canvas').length,
        textLen: (document.body.innerText || '').trim().length,
        hasLogin: /Entra no Blue World|Continuar como visitante/i.test(document.body.innerText || ''),
      }))()`,
      returnByValue: true,
    });
    bootInfo = bootRes.result?.value || {};
    if (bootInfo.canvas > 0 && bootInfo.textLen > 50) { booted = true; break; }
    await sleep(3000);
  }
  report.timings.booted = booted;
  report.timings.bootInfo = bootInfo;
  report.timings.totalMs = Date.now() - t0;

  const evalRes = await s('Runtime.evaluate', {
    expression: `(() => {
      const body = (document.body.innerText || '').replace(/\\s+/g, ' ').trim();
      return {
        title: document.title,
        url: location.href,
        canvas: document.querySelectorAll('canvas').length,
        text: body.slice(0, 1200),
        buttons: [...document.querySelectorAll('button')].map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30),
        loading: body.includes('A carregar') || body.includes('Loading'),
      };
    })()`,
    returnByValue: true,
  });
  const value = evalRes.result?.value || {};
  report.title = value.title;
  report.url = value.url;
  report.canvas = value.canvas;
  report.texts = value.buttons;
  report.bodyPreview = value.text;
  report.loading = value.loading;

  const shot = await s('Page.captureScreenshot', { format: 'png' });
  const shotPath = path.join(OUT, 'prod-home.png');
  fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
  report.screenshot = shotPath;

  if (process.env.GUEST === '1') {
    // Espera que o ecrã de entrada apareça.
    let loginReady = false;
    for (let i = 0; i < 20; i++) {
      const res = await s('Runtime.evaluate', {
        expression: `/Continuar como visitante/i.test(document.body.innerText || '')`,
        returnByValue: true,
      });
      if (res.result?.value === true) { loginReady = true; break; }
      await sleep(3000);
    }
    report.loginReady = loginReady;

    const clicked = await s('Runtime.evaluate', {
      expression: `(() => {
        const els = [...document.querySelectorAll('button, a, [role="button"], span, div')]
          .filter(el => /^\\s*Continuar como visitante\\s*$/i.test(el.textContent || ''));
        const target = els[0]?.closest('button, a, [role="button"]') || els[0];
        if (!target) return false;
        target.scrollIntoView({ block: 'center' });
        target.click();
        return true;
      })()`,
      returnByValue: true,
    });
    report.guestClick = clicked.result?.value === true;

    // Espera o jogo entrar (o modal desaparece e a cena 3D fica ativa).
    let inGame = false;
    for (let i = 0; i < 25; i++) {
      const res = await s('Runtime.evaluate', {
        expression: `(() => {
          const body = (document.body.innerText || '').replace(/\\s+/g, ' ').trim();
          return {
            inGame: body.includes('BLUE CITY') && !body.includes('Continuar como visitante'),
            textLen: body.length,
            canvas: document.querySelectorAll('canvas').length,
          };
        })()`,
        returnByValue: true,
      });
      const v = res.result?.value || {};
      if (v.inGame) { inGame = true; break; }
      await sleep(3000);
    }
    report.timings.inGame = inGame;
    await sleep(3000);

    const gameRes = await s('Runtime.evaluate', {
      expression: `(() => {
        const body = (document.body.innerText || '').replace(/\\s+/g, ' ').trim();
        return {
          url: location.href,
          canvas: document.querySelectorAll('canvas').length,
          text: body.slice(0, 900),
          hasDialog: !!document.querySelector('[role="dialog"]'),
        };
      })()`,
      returnByValue: true,
    });
    const game = gameRes.result?.value || {};
    report.game = game;
    const gameShot = await s('Page.captureScreenshot', { format: 'png' });
    const gamePath = path.join(OUT, 'prod-game.png');
    fs.writeFileSync(gamePath, Buffer.from(gameShot.data, 'base64'));
    report.gameScreenshot = gamePath;
  }

  report.errors = consoleErrors.slice(0, 25);
  report.exceptions = exceptions.slice(0, 15);
  report.ok = !!value.title && booted && consoleErrors.length === 0 && exceptions.length === 0;
  if (process.env.GUEST === '1') {
    report.ok = report.ok && report.guestClick === true && report.timings.inGame === true;
  }
} catch (err) {
  report.fatal = String(err && err.stack || err);
} finally {
  try { ws?.close(); } catch {}
  try { chrome.kill(); } catch {}
  fs.writeFileSync(path.join(OUT, 'prod-smoke.json'), JSON.stringify(report, null, 2));
}

console.log(JSON.stringify(report, null, 2));
process.exit(report.fatal ? 1 : 0);
