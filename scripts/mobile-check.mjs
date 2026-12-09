/**
 * mobile-check.mjs — valida a deteção automática de dispositivo/orientação
 * e o layout móvel do Blue World.
 *
 * Emula um Pixel/Android em retrato (390×844), entra como visitante e verifica:
 *  • data-bw-device / data-bw-orientation no <html>;
 *  • ecrã "Roda o telemóvel" + botão de ativação;
 *  • HUD em retrato (quick rail de ações + dock escondido);
 *  • sheet "Ações" abre e fecha;
 *  • rotação para horizontal (844×390) esconde o aviso e repõe o layout.
 *
 * Uso: node scripts/mobile-check.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CDP_PORT = Number(process.env.CDP_PORT || 9224);
const APP = process.env.APP_URL || 'http://localhost:3000';
const APP_HOST = process.env.APP_HOST || '';
const APP_IP = process.env.APP_IP || '';
const OUT = path.resolve(process.env.OUT_DIR || '.visual');
// Fora da pasta do projeto: o Vite não deve vigiar o perfil do Chrome.
const PROFILE = path.join(os.tmpdir(), `bw-chrome-mobile-${process.pid}`);

fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(PROFILE, { recursive: true, force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = [
  '--headless=new',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-extensions',
  '--disable-background-networking',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--window-size=390,844',
  '--enable-unsafe-swiftshader',
];
if (APP_HOST && APP_IP) args.push(`--host-resolver-rules=MAP ${APP_HOST} ${APP_IP}`);
args.push('about:blank');

const chrome = spawn(CHROME, args, { stdio: 'ignore' });

let ws;
let nextId = 0;
let stage = 'arranque';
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
        reject(new Error(`timeout ${method} (fase: ${stage})`));
      }
    }, 60000);
  });
}

async function waitForCdp() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(250);
  }
  throw new Error('CDP não arrancou');
}

const report = {
  app: APP,
  ok: false,
  portrait: {},
  sheet: {},
  landscape: {},
  errors: [],
  exceptions: [],
  shots: {},
};

async function evalJson(s, expression) {
  const res = await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return res.result?.value;
}

async function shot(s, name) {
  const res = await s('Page.captureScreenshot', { format: 'png' });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
  return file;
}

async function clickText(s, text) {
  return evalJson(
    s,
    `(() => {
      const re = new RegExp(${JSON.stringify(text)}, 'i');
      const els = [...document.querySelectorAll('button, a, [role="button"]')]
        .filter(el => re.test((el.innerText || el.textContent || '').trim()));
      const target = els[0];
      if (!target) return false;
      target.scrollIntoView({ block: 'center' });
      target.click();
      return true;
    })()`
  );
}

async function waitFor(s, expression, tries = 30, delay = 1500) {
  for (let i = 0; i < tries; i++) {
    if (await evalJson(s, expression)) return true;
    await sleep(delay);
  }
  return false;
}

try {
  stage = 'arrancar CDP';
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
      exceptions.push(
        msg.params?.exceptionDetails?.exception?.description ||
          msg.params?.exceptionDetails?.text ||
          'exception'
      );
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrors.push(
        (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 4000)
      );
    }
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);

  await s('Page.enable');
  await s('Runtime.enable');
  await s('Log.enable');
  await s('Network.enable');
  await s('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 3,
    mobile: true,
    screenWidth: 390,
    screenHeight: 844,
    screenOrientation: { type: 'portraitPrimary', angle: 0 },
  });
  await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await s('Emulation.setUserAgentOverride', {
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    platform: 'Android',
    acceptLanguage: 'pt-PT',
  });

  await s('Page.navigate', { url: APP });
  await sleep(5000);

  stage = 'esperar botão de visitante';
  const loginReady = await waitFor(
    s,
    `/Continuar como visitante/i.test(document.body.innerText || '')`,
    40,
    1500
  );
  report.portrait.loginReady = loginReady;
  if (loginReady) await clickText(s, 'Continuar como visitante');

  stage = 'esperar jogo';
  const inGame = await waitFor(
    s,
    `(() => {
      const t = document.body.innerText || '';
      return document.querySelectorAll('canvas').length > 0 && /BLUE CITY/i.test(t) && !/Continuar como visitante/i.test(t);
    })()`,
    45,
    1500
  );
  report.portrait.inGame = inGame;
  await sleep(1500);

  report.portrait.state = await evalJson(
    s,
    `(() => {
      const d = document.documentElement.dataset;
      const text = document.body.innerText || '';
      const buttons = [...document.querySelectorAll('button')].map(b => (b.innerText || '').trim()).filter(Boolean);
      return {
        device: d.bwDevice || null,
        orientation: d.bwOrientation || null,
        os: d.bwOs || null,
        touch: d.bwTouch || null,
        width: innerWidth,
        height: innerHeight,
        hasGate: /Roda o telemóvel/i.test(text),
        activateButton: buttons.some(b => /Ativar ecrã horizontal/i.test(b)),
        continueButton: buttons.some(b => /Continuar em retrato/i.test(b)),
        tutorialVisible: /Bem-vindo ao Blue World/i.test(text),
      };
    })()`
  );
  report.shots.portraitGate = await shot(s, 'mobile-01-gate.png');

  // Continuar em retrato → HUD adaptado.
  await clickText(s, 'Continuar em retrato');
  await sleep(1200);
  report.portrait.afterContinue = await evalJson(
    s,
    `(() => {
      const text = document.body.innerText || '';
      const joystick = document.querySelector('[data-bw-joystick]');
      const orb = document.querySelector('[data-bw-action-orb]');
      const dpad = document.querySelector('[data-bw-dpad]');
      const voice = document.querySelector('[data-bw-voice-ptt]');
      return {
        gateGone: !/Roda o telemóvel/i.test(text),
        hasJoystick: !!joystick,
        hasActionOrb: !!orb,
        dpadGone: !dpad,
        hasVoiceButton: !!voice,
        bodyHasBlueCity: /BLUE CITY/i.test(text),
      };
    })()`
  );
  report.shots.portraitHud = await shot(s, 'mobile-02-portrait-hud.png');

  // Abrir o botão redondo de ação (roda de ações).
  const openedWheel = await evalJson(
    s,
    `(() => {
      const b = document.querySelector('[data-bw-action-orb]');
      if (!b) return false;
      b.click();
      return true;
    })()`
  );
  await sleep(650);
  report.wheel = {
    opened: openedWheel,
    state: await evalJson(
      s,
      `(() => {
        const text = document.body.innerText || '';
        return {
          hasMode: /Modo\\s*ação/i.test(text),
          hasJump: /Pular/i.test(text),
          hasMore: /Mais/i.test(text),
          hasEnter: /Entrar/i.test(text),
        };
      })()`
    ),
  };
  report.shots.wheel = await shot(s, 'mobile-03-action-wheel.png');

  // "Mais" abre a folha completa de ações.
  const openedSheet = await evalJson(
    s,
    `(() => {
      const b = [...document.querySelectorAll('button')].find(x => (x.innerText || '').trim() === '⋯\\nMais' || (x.innerText || '').trim() === 'Mais');
      if (!b) return false;
      b.click();
      return true;
    })()`
  );
  await sleep(700);
  report.sheet.opened = openedSheet;
  report.sheet.state = await evalJson(
    s,
    `(() => {
      const text = document.body.innerText || '';
      return {
        hasSheetTitle: /Ações/i.test(text),
        hasJobs: /Empregos/i.test(text),
        hasPresident: /Presidente/i.test(text),
        hasClose: [...document.querySelectorAll('button')].some(b => (b.innerText || '').trim() === '✕'),
      };
    })()`
  );
  if (report.sheet.state?.hasClose) {
    await evalJson(
      s,
      `(() => {
        const b = [...document.querySelectorAll('button')].find(x => (x.innerText || '').trim() === '✕');
        b?.click();
        return !!b;
      })()`
    );
  }
  report.shots.sheet = await shot(s, 'mobile-04-sheet.png');
  await sleep(500);

  // Rodar para horizontal.
  await s('Emulation.setDeviceMetricsOverride', {
    width: 844,
    height: 390,
    deviceScaleFactor: 3,
    mobile: true,
    screenWidth: 844,
    screenHeight: 390,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  });
  await sleep(1500);
  report.landscape.state = await evalJson(
    s,
    `(() => {
      const d = document.documentElement.dataset;
      const text = document.body.innerText || '';
      return {
        device: d.bwDevice || null,
        orientation: d.bwOrientation || null,
        width: innerWidth,
        height: innerHeight,
        gateGone: !/Roda o telemóvel/i.test(text),
        hasBlueCity: /BLUE CITY/i.test(text),
        quickRailGone: ![...document.querySelectorAll('button')].some(b => (b.title || '') === 'Todas as ações'),
      };
    })()`
  );
  report.shots.landscape = await shot(s, 'mobile-04-landscape.png');

  report.errors = consoleErrors.slice(0, 20);
  report.exceptions = exceptions.slice(0, 10);
  report.ok =
    report.portrait.loginReady === true &&
    report.portrait.inGame === true &&
    report.portrait.state?.device === 'phone' &&
    report.portrait.state?.orientation === 'portrait' &&
    report.portrait.state?.hasGate === true &&
    report.portrait.state?.activateButton === true &&
    report.portrait.afterContinue?.gateGone === true &&
    report.portrait.afterContinue?.hasJoystick === true &&
    report.portrait.afterContinue?.hasActionOrb === true &&
    report.portrait.afterContinue?.dpadGone === true &&
    report.portrait.afterContinue?.hasVoiceButton === true &&
    report.wheel?.opened === true &&
    report.wheel.state?.hasMode === true &&
    report.wheel.state?.hasJump === true &&
    report.sheet.state?.hasSheetTitle === true &&
    report.landscape.state?.orientation === 'landscape' &&
    report.landscape.state?.gateGone === true &&
    report.landscape.state?.quickRailGone === true &&
    consoleErrors.length === 0 &&
    exceptions.length === 0;
} catch (err) {
  report.fatal = String((err && err.stack) || err);
} finally {
  try { ws?.close(); } catch {}
  try { chrome.kill(); } catch {}
  fs.writeFileSync(path.join(OUT, 'mobile-check.json'), JSON.stringify(report, null, 2));
}

console.log(JSON.stringify(report, null, 2));
process.exit(report.fatal || !report.ok ? 1 : 0);
