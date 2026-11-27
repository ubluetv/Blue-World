/**
 * offline.mjs — arranca o Blue World em modo OFFLINE (sem internet).
 *
 * O jogo corre inteiramente no computador: HTTP + Socket.IO + SQLite locais.
 * Não precisa de Redis, Firebase, contas na nuvem nem acesso à internet.
 * Os dados ficam em data/ e persistem entre arranques.
 *
 * Uso:  npm run offline
 * Depois abre:  http://localhost:3100
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });

const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: process.env.PORT || '3100',
  DATA_DIR: dataDir,
  // Modo offline: desativa integrações que exigem rede.
  OFFLINE_MODE: '1',
  REDIS_URL: '',
  FIREBASE_API_KEY: '',
};

console.log('🌐 Blue World — modo OFFLINE');
console.log('   Servidor local: http://localhost:' + env.PORT);
console.log('   Dados: ' + dataDir);
console.log('   (Sem internet necessária. Ctrl+C para parar.)\n');

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: root,
  env,
  stdio: 'inherit',
});

child.on('exit', (code) => process.exit(code ?? 0));

const shutdown = () => {
  console.log('\n🛑 A encerrar o servidor offline…');
  child.kill('SIGINT');
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
