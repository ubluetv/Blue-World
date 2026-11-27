// scripts/clean-test-data.mjs — remove contas e perfis criados pelos testes.
// Uso: para o servidor primeiro (o estado social vive em memória), corre este
// script e volta a arrancar o servidor.
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.resolve('data');
const TEST_PROFILE = /^BW-(UI|NOTIF|MMO|TEST|PUB)-/i;
const TEST_EMAIL = /^teste\.[a-z0-9]+@blueworld\.local$/i;

function readJson(file) {
  const raw = fs.readFileSync(path.join(DATA, file), 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function writeJson(file, value) {
  fs.writeFileSync(path.join(DATA, file), JSON.stringify(value, null, 2), 'utf8');
}

// ——— Contas ———
const users = readJson('users.json');
const keptUsers = users.filter((u) => !TEST_EMAIL.test(u.email || ''));
const removedUserIds = new Set(
  users.filter((u) => TEST_EMAIL.test(u.email || '')).map((u) => u.id)
);

const sessions = readJson('sessions.json');
const sessionList = Array.isArray(sessions) ? sessions : sessions.value || [];
const keptSessions = sessionList.filter((s) => !removedUserIds.has(s.userId));

// ——— Social ———
const social = readJson('social.json');
const isTest = (id) => TEST_PROFILE.test(id || '');

const profiles = {};
for (const [id, profile] of Object.entries(social.profiles || {})) {
  if (!isTest(id)) profiles[id] = profile;
}

const friends = {};
for (const [id, list] of Object.entries(social.friends || {})) {
  if (isTest(id)) continue;
  const kept = (list || []).filter((friendId) => !isTest(friendId));
  if (kept.length) friends[id] = kept;
}

const requests = (social.requests || []).filter(
  (r) => !isTest(r.from) && !isTest(r.to)
);
const messages = (social.messages || []).filter(
  (m) => !isTest(m.from) && !isTest(m.to)
);
const calls = (social.calls || []).filter((c) => !isTest(c.from) && !isTest(c.to));

const nextSocial = {
  ...social,
  profiles,
  friends,
  requests,
  messages,
  calls,
};

writeJson('users.json', keptUsers);
writeJson('sessions.json', keptSessions);
writeJson('social.json', nextSocial);

console.log(
  `Contas: ${users.length} → ${keptUsers.length} | ` +
    `perfis: ${Object.keys(social.profiles || {}).length} → ${Object.keys(profiles).length} | ` +
    `mensagens: ${(social.messages || []).length} → ${messages.length} | ` +
    `chamadas: ${(social.calls || []).length} → ${calls.length}`
);
