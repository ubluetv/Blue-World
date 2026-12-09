# Blue World na Cloudflare (Workers + Assets)

Este projeto é **full-stack**: o cliente React/Vite é servido pelo mesmo
servidor Express que guarda contas, carteiras, terrenos, pagamentos, economia e
multiplayer em SQLite. O Cloudflare Workers não corre esse servidor nem tem um
disco persistente como `/app/data`, por isso a arquitetura recomendada é:

```
Browser
  │
  ▼
Cloudflare Worker (blue-world.<conta>.workers.dev)
  ├─ /            → assets estáticos do Vite (dist/)
  ├─ /api/*       → proxy para https://blue-world.onrender.com
  └─ /socket.io/* → proxy WebSocket/polling para o Render
                         │
                         ▼
                  Express + SQLite (Render, /app/data)
```

O browser vê **um único domínio**, por isso não há problemas de CORS. O Render
continua a ser a fonte de verdade e os webhooks do PayPal continuam a apontar
diretamente para lá.

## Estado atual

- **Front door ativo:** https://blue-city.universeblue20.workers.dev
- **Front door alvo:** https://blue-world.universeblue20.workers.dev
- **Backend:** https://blue-world.onrender.com
- **Worker:** `blue-world` no `wrangler.toml` (Cloudflare Workers Builds, ligado
  a `go-nerds10/Blue-City`)

> O projeto Cloudflare ligado ao repositório ainda se chama `blue-city`, por
> isso o URL ativo é o antigo. Renomeia o projeto para `blue-world` (ou cria um
> novo ligado ao mesmo repositório) para ativar o novo endereço. O
> `wrangler.toml` já está preparado para `blue-world`.
>
> O formato `workers.dev` é sempre `<worker>.<subdomínio-da-conta>.workers.dev`.
> Nesta conta o subdomínio é `universeblue20`; por isso o URL curto
> `https://blue-world.workers.dev` não é atribuível. Para um endereço mais curto
> é preciso um domínio próprio (por exemplo `blueworld.pt`).

## Ficheiros

| Ficheiro | Função |
| --- | --- |
| `worker/index.ts` | Worker: serve assets e faz proxy de `/api` + `/socket.io` |
| `wrangler.toml` | Nome, entrypoint e pasta `dist/` dos assets |
| `package.json` | `npm run cf:deploy` e `npm run cf:dev` |

## Ativar o nome `blue-world`

O projeto que está ligado ao repositório chama-se `blue-city`. Para mudar para
`blue-world` sem perder o deploy automático:

1. Abre **Workers & Pages → `blue-city` → Settings → General**.
2. Usa **Rename** para mudar o nome do Worker/projeto para `blue-world`.
3. Confirma que o próximo deploy corre com `npx wrangler deploy` (o
   `wrangler.toml` já tem `name = "blue-world"`).

Em alternativa, cria um projeto novo `blue-world` ligado ao mesmo repositório
(`go-nerds10/Blue-City`) e mantém o `blue-city` até validares o novo URL.

## Criar o Worker na dashboard

1. Abre **Workers & Pages → Create → Workers → Connect to Git**.
2. Autoriza o GitHub e escolhe o repositório **`go-nerds10/Blue-City`**
   (branch `main`).
3. Configuração do build:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Root directory:** `/`
4. Cria o Worker com o nome `blue-world` (tem de coincidir com
   `name` no `wrangler.toml`).
5. No primeiro deploy, a Cloudflare instala as dependências, corre o Vite e
   publica os assets + o Worker.

> **Package manager:** este repositório usa **npm** (`package-lock.json`). O
> `bun.lock` antigo foi removido para a Cloudflare não tentar
> `bun install --frozen-lockfile` com um lockfile desatualizado. Se aparecer
> `bun install` no log, confirma que o commit publicado já não tem `bun.lock`
> e faz **Retry deployment**.

Não são precisas variáveis obrigatórias. Opcionalmente, define
`API_ORIGIN=https://blue-world.onrender.com` nas variáveis do Worker para
tornar o destino explícito.

## Depois do primeiro deploy

1. **Render:** garante o plano **Starter** (always-on) e o disco `/app/data`.
   Com o plano Free o serviço hiberna e o proxy pode devolver 502/timeout no
   primeiro pedido.
2. **Render → `APP_URL`:** coloca o URL público da Cloudflare (ou o domínio
   próprio) para o regresso do PayPal voltar ao site certo.
   O webhook do PayPal deve continuar em
   `https://blue-world.onrender.com/api/payments/paypal/webhook`.
3. **Firebase Authentication → Authorized domains:** adiciona
   `blue-world.<conta>.workers.dev` e o domínio próprio, se usares.
4. **AdSense:** adiciona o mesmo domínio à lista de sites.
5. **`ALLOWED_ORIGINS` no Render:** por omissão é `*`, mas se estiver
   restringido inclui o domínio da Cloudflare. O Socket.IO usa a mesma lista.

## Testar localmente

```bash
npm run build
npx wrangler dev
```

O `wrangler dev` serve os assets e encaminha a API para o Render (ou para
`API_ORIGIN`). Para testar contra o servidor local, define
`API_ORIGIN=http://localhost:3000` em `.dev.vars` (não versionar).

## Limitações importantes

- **Não é uma migração total.** O backend continua no Render. Migrar SQLite
  para D1 e Socket.IO para Durable Objects é um projeto à parte (auth,
  pagamentos, economia e multiplayer teriam de ser reescritos).
- **Uploads/ficheiros:** se no futuro houver uploads, usar R2 em vez do disco
  do Render.
- **Segredos:** `PAYPAL_*`, `ADMIN_*`, `RESEND_*` e `BANK_*` ficam apenas no
  Render; nunca no Worker nem no repositório.
- **WebSockets:** o proxy preserva o upgrade 101; o Socket.IO usa
  `websocket` com fallback para `polling`.
