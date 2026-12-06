# Deploy no Render — passo a passo

> **Estado atual:** https://blue-world.onrender.com — deploy **Docker** (Dockerfile).
> O SQLite vive em `/app/data/world.db`; para persistir, o disco tem de estar
> montado em **`/app/data`** (ver secção do disco).

O Blue World corre no Render como **Web Service** com um **disco persistente**
para o SQLite (`world.db`, contas, terrenos e mensagens).

## Opção A — Blueprint (mais rápido)

1. Faz push do projeto para um repositório GitHub.
2. No Render: **Dashboard → New → Blueprint**.
3. Liga o repositório — o Render lê `render.yaml` automaticamente.
4. Preenche as variáveis `sync: false` (Firebase / SERVER_URL, se usares).
5. **Apply**. O serviço fica em `https://blue-world.onrender.com`.

## Opção B — Web Service manual (dashboards/novo)

Na página que abriste
(`https://dashboard.render.com/web/new?onboarding=active`):

> O serviço atual foi criado como **Docker** (deteta o `Dockerfile`
> automaticamente; não precisas de build/start command). A opção **Node**
> também funciona com os comandos indicados.

| Campo | Docker (atual) | Node nativo |
|---|---|---|
| Runtime | **Docker** | **Node** |
| Build Command | (do `Dockerfile`) | `npm install && npm run build` |
| Start Command | (do `Dockerfile` → `npm start`) | `npm start` |
| Plan | **Starter** | **Starter** |
| Region | Frankfurt | Frankfurt |
| Health Check Path | `/api/health` | `/api/health` |

> No **plano Free** o Render não permite discos e o serviço adormece. Podes usar
> Free sem disco (dados perdidos a cada reinício) ou Starter com disco
> (recomendado para o mundo persistente).

### Variáveis de ambiente (Environment)

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `10000` |
| `DATA_DIR` | `/app/data` (Docker) ou `/opt/render/project/src/data` (Node) |
| `ALLOWED_ORIGINS` | `*` |
| `FIREBASE_API_KEY` | (opcional — da tua config Firebase) |
| `SERVER_URL` | `https://blue-world.onrender.com` (ou o teu domínio) |
| `REDIS_URL` | (opcional — só se usares Redis) |

### Disco persistente (IMPORTANTE)

Sem disco, o Render apaga `data/` a cada deploy e perdes contas/terrenos.

**O serviço atual usa Docker** (`Dockerfile`), com working dir `/app`. Nesse caso:

| Campo | Valor |
|---|---|
| Name | `blue-world-data` |
| Mount Path | **`/app/data`** |
| Size | 1 GB |

E define a variável `DATA_DIR=/app/data`.

> Se em vez disso usares o **Blueprint** (`render.yaml`, runtime Node nativo),
> o mount path correto é `/opt/render/project/src/data` e o `DATA_DIR` deve
> apontar para esse caminho. Confirma sempre em `/api/health` o campo
> `storage.dbFile`: o caminho indicado tem de estar dentro do disco montado.

### Plano (serviço sempre online)

O plano **Free adormece após ~15 minutos sem tráfego** — o primeiro acesso
seguinte mostra “SERVICE WAKING UP” e demora ~60 s. Para um MMO sempre online,
o serviço tem de estar em **Starter** (ou superior). O disco persistente também
exige plano pago.

> Existe um workflow `.github/workflows/keep-alive.yml` que faz ping ao
> `/api/health` a cada 10 minutos para evitar o spin-down enquanto o serviço
> estiver em Free. Isso **não** resolve a falta de disco nem deve substituir o
> upgrade para Starter (consome as 750 h/mês do plano Free).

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
