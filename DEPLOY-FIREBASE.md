# Deploy com Firebase + GitHub — Blue World

O Blue World tem duas partes que precisam de deploy:

| Parte | O que é | Onde corre |
|---|---|---|
| **Frontend** | HTML/JS/CSS (pasta `dist/`) | Firebase Hosting ✅ |
| **API + Socket.IO + SQLite** | servidor Node (`server.ts`) | Cloud Run (ou Render) |

> ⚠️ O **Firebase Hosting sozinho serve só ficheiros estáticos**. A API
> (`/api/*`) e o multijogador (WebSocket) precisam do servidor Node no
> **Cloud Run**. Se ainda não tens o servidor no Cloud Run, o frontend vai
> carregar mas a API vai falhar. Nesse caso, mantém o deploy do Render para
> a API e aponta o frontend para lá (`VITE_SERVER_URL`).

---

## 1. Preparar o Firebase (uma vez)

1. Instala a Firebase CLI:
   ```bash
   npm install -g firebase-tools
   ```

2. Faz login:
   ```bash
   firebase login
   ```

3. Verifica o projeto:
   ```bash
   firebase projects:list
   ```
   Deve aparecer `gen-lang-client-0976587557`.

4. Ativa o Hosting no projeto:
   - Firebase Console → **Hosting** → **Get started**
   - Aceita os passos (não é preciso alterar nada)

5. Cria a **Service Account** para o GitHub Actions:
   - Firebase Console → ⚙️ **Project settings** → **Service accounts**
   - **Generate new private key** → descarrega um `.json`
   - Abre o ficheiro e **copia todo o conteúdo**

6. No GitHub → repo **ubluetv/Blue-World** → **Settings → Secrets and variables → Actions → New repository secret**:
   - Nome: `FIREBASE_SERVICE_ACCOUNT`
   - Valor: o conteúdo do `.json` copiado

---

## 2. Deploy automático (GitHub Actions)

O workflow `.github/workflows/firebase-hosting.yml` já está no repo.

Sempre que fizeres push para `main` com alterações no frontend, o GitHub:
1. Instala dependências
2. Corre `npm run build`
3. Faz deploy do `dist/` para o Firebase Hosting

Podes também disparar manualmente: GitHub → **Actions → Deploy Firebase Hosting → Run workflow**.

**URL final:** `https://gen-lang-client-0976587557.web.app`

---

## 3. Deploy manual (alternativa)

```bash
npm install
npm run build
firebase deploy --only hosting --project gen-lang-client-0976587557
```

---

## 4. Servidor (API + Socket.IO) — Cloud Run

O `Dockerfile` já está pronto. Para fazer deploy no Cloud Run:

```bash
# 1. Autenticar no Google Cloud
gcloud auth login

# 2. Definir projeto
gcloud config set project gen-lang-client-0976587557

# 3. Compilar imagem
gcloud builds submit --tag gcr.io/gen-lang-client-0976587557/blue-world

# 4. Deploy no Cloud Run (com disco persistente)
gcloud run deploy blue-world \
  --image gcr.io/gen-lang-client-0976587557/blue-world \
  --platform managed \
  --region europe-west1 \
  --port 3000 \
  --allow-unauthenticated
```

Depois pegas no URL do Cloud Run e:

### Opção A — frontend no Firebase chama API no Cloud Run
No GitHub → Secrets → adiciona:
- `VITE_SERVER_URL` = `https://blue-world-xxxx.a.run.app`

E no workflow, antes do build:
```yaml
- name: Build frontend
  run: npm run build
  env:
    VITE_SERVER_URL: ${{ secrets.VITE_SERVER_URL }}
```

### Opção B — rewrite no firebase.json (proxy transparente)
Adiciona em `hosting.rewrites`:
```json
{ "source": "/api/**", "destination": "https://blue-world-xxxx.a.run.app/api/**" },
{ "source": "/socket.io/**", "destination": "https://blue-world-xxxx.a.run.app/socket.io/**" }
```
(Substitui pelo URL real do Cloud Run.)

---

## 5. Domínio próprio

Firebase Console → **Hosting → Add custom domain** → segue as instruções DNS.

---

## 6. Verificação

Depois do deploy:
```bash
curl https://gen-lang-client-0976587557.web.app/api/health
```
Deve devolver `{"status":"ok","world":"BLUE WORLD v4.0 Online",...}`.

Se der 404/503, o servidor (Cloud Run) ainda não está ligado — ver passo 4.

---

## Resumo do que já está no repo

- `firebase.json` — config do Hosting (cache, SPA rewrites)
- `.firebaserc` — projeto `gen-lang-client-0976587557`
- `.github/workflows/firebase-hosting.yml` — deploy automático no push
- `Dockerfile` — imagem do servidor para Cloud Run
