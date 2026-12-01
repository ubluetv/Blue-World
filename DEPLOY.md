# Blue World — Colocar no ar

O projeto já está pronto para produção: o servidor Express serve o build do Vite
(`dist/`) e as contas ficam em `data/users.json` + `data/sessions.json`.

## 1. Testar produção localmente

```powershell
npm run build
$env:NODE_ENV="production"; $env:PORT="3100"; npm start
# abrir http://localhost:3100
```

Verifica:

```powershell
Invoke-RestMethod http://localhost:3100/api/health
Invoke-RestMethod http://localhost:3100/api/auth/config
```

## 2. Publicar no Render (recomendado — tem disco persistente)

1. Cria um repositório no GitHub e envia o projeto (sem `node_modules`, `dist`, `.env`, `data`).
2. Em [render.com](https://render.com) → **New → Blueprint** → escolhe o repositório.
3. O `render.yaml` já define:
   - build: `npm install && npm run build`
   - start: `npm start`
   - disco persistente em `/var/data` com `DATA_DIR=/var/data`
   - health check em `/api/health`
4. No painel do serviço → **Environment**, preenche:
   - `GEMINI_API_KEY` (opcional, para a Blue MIND)
   - `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_MODE=live`
   - `ALLOWED_ORIGINS=https://o-teu-servico.onrender.com`
5. Deploy. O URL fica `https://blue-world.onrender.com` (ou o nome que escolheres).

> O plano gratuito do Render não tem disco persistente — as contas perdem-se
> a cada deploy. Usa o plano Starter ou um VPS/Docker com volume.

## 3. Publicar com Docker (VPS, Railway, Fly.io, etc.)

```bash
docker build -t blue-world .
docker run -d --name blue-world \
  -p 3000:3000 \
  -v blueworld-data:/app/data \
  -e NODE_ENV=production \
  -e DATA_DIR=/app/data \
  -e GEMINI_API_KEY=... \
  blue-world
```

O `Dockerfile` já compila o frontend e arranca o servidor com `tsx`.

Em Railway: **New Project → Deploy from GitHub**. O `Procfile` e o `Dockerfile`
são detetados automaticamente. Adiciona um **Volume** montado em `/app/data`
e define `DATA_DIR=/app/data`.

## 4. Login com Google (obrigatório depois do deploy)

O Firebase só aceita o popup do Google em domínios autorizados.

1. [Firebase Console](https://console.firebase.google.com) → projeto
   `gen-lang-client-0976587557` → **Authentication → Settings → Authorized domains**.
2. Adiciona o domínio público, por exemplo `blue-world.onrender.com`.
3. Mantém `localhost` para desenvolvimento.

Sem este passo o botão “Entrar com Google” devolve `auth/unauthorized-domain`.
O login por **email + palavra-passe** funciona imediatamente, sem configuração.

## 5. Pagamentos reais

Sem credenciais PayPal, os depósitos ficam `pending` e não creditam a carteira.
Define no alojamento:

- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_MODE=live`
- `BLUEWORLD_PAY_EMAIL` (Blue World Pay)
- `BANK_TRANSFER_IBAN`, `BANK_TRANSFER_NAME` (transferência bancária)

O webhook do PayPal deve apontar para
`https://o-teu-dominio/api/payments/paypal/webhook`.

## 6. Backup das contas

`data/users.json` e `data/sessions.json` são a base de contas. Faz backup
periódico do volume (`/var/data` ou `/app/data`). Não coloques `data/` no Git.

## 7. Verificação rápida depois do deploy

```powershell
Invoke-RestMethod https://o-teu-dominio/api/health
Invoke-RestMethod https://o-teu-dominio/api/auth/config
# deve devolver emailEnabled=true e googleEnabled=true
```

Depois abre o jogo, cria uma conta com email, fecha o navegador e volta a entrar:
o saldo de 500 BC e a reputação devem ser restaurados.
