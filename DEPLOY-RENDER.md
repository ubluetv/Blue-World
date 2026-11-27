# Deploy no Render — passo a passo

O Blue World corre no Render como **Web Service** (Node) com um **disco
persistente** para o SQLite (`data/world.db`, contas, terrenos e mensagens).

## Opção A — Blueprint (mais rápido)

1. Faz push do projeto para um repositório GitHub.
2. No Render: **Dashboard → New → Blueprint**.
3. Liga o repositório — o Render lê `render.yaml` automaticamente.
4. Preenche as variáveis `sync: false` (Firebase / SERVER_URL, se usares).
5. **Apply**. O serviço fica em `https://blue-world.onrender.com`.

## Opção B — Web Service manual (dashboards/novo)

Na página que abriste
(`https://dashboard.render.com/web/new?onboarding=active`):

| Campo | Valor |
|---|---|
| Runtime | **Node** |
| Build Command | `npm install && npm run build` |
| Start Command | `npm start` |
| Plan | **Starter** (o disco persistente exige plano pago) |
| Region | Frankfurt (mais perto de Portugal/Brasil) |
| Health Check Path | `/api/health` |

> No **plano Free** o Render não permite discos. Podes usar Free sem disco
> (dados perdidos a cada reinício) ou Starter com disco (recomendado).

### Variáveis de ambiente (Environment)

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `10000` |
| `DATA_DIR` | `/opt/render/project/src/data` |
| `ALLOWED_ORIGINS` | `*` |
| `FIREBASE_API_KEY` | (opcional — da tua config Firebase) |
| `SERVER_URL` | `https://blue-world.onrender.com` (ou o teu domínio) |
| `REDIS_URL` | (opcional — só se usares Redis) |

### Disco persistente (IMPORTANTE)

Sem disco, o Render apaga `data/` a cada deploy e perdes contas/terrenos:

1. No serviço → **Disks** → **Add Disk**.
2. Name: `blue-world-data`
3. Mount Path: `/opt/render/project/src/data`
4. Size: 1 GB

> O `DATA_DIR` tem de apontar exatamente para o mount path do disco.

## Depois de deploy

- Abre `https://blue-world.onrender.com/api/health` → `{"status":"ok"}`.
- Abre `https://blue-world.onrender.com/api/world/health` → engine v2 ativo.
- No APK/PWA, define `VITE_SERVER_URL=https://blue-world.onrender.com` antes
  de `npm run build` (ou `SERVER_URL` no Render).

## Notas

- O plano Free adormece após inatividade; o primeiro pedido demora ~30s.
- O Firebase Google requer adicionar o domínio `*.onrender.com` em
  **Firebase Console → Authentication → Domains autorizados**.
- O WebSocket (Socket.IO) funciona no Render sem configuração extra.
- Para domínio próprio: **Settings → Custom Domain** no Render.
