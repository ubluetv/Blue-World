/**
 * build.mjs — build de produção do Blue World.
 *
 * Força NODE_ENV=production antes de invocar o Vite. Sem isto, quando o
 * NODE_ENV não está definido, o React resolve a sua build de desenvolvimento
 * e o bundle cresce ~700 kB (com avisos de dev e DevTools desnecessários).
 *
 * Uso: node scripts/build.mjs [args do vite build]
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VITE_BIN = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

const result = spawnSync(process.execPath, [VITE_BIN, 'build', ...process.argv.slice(2)], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production' },
});

process.exit(result.status ?? 1);
