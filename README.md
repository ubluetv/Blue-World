<div align="center">

# 🌐 Blue World
### MMO & Mundo Económico e Social

**Jogar agora:** **https://blue-world.onrender.com**

</div>

---

## O que é

Blue World é um MMO 3D persistente onde cada cidadão entra com **500 BC**, explora
cidades, compra terrenos, constrói, trabalha, faz negócios, anda de táxi, conduz,
corre corridas, entra na igreja e pode até candidatar-se a Presidente.

O mundo continua a evoluir mesmo quando não estás ligado: agentes autónomos
passeiam, vendem, conversam e fazem campanha; as cidades crescem e guardam
memória de tudo no servidor.

## Funcionalidades

- **Mundo 3D aberto** — várias cidades, estradas, mar, voo sem limite de altitude.
- **Conta persistente** — 500 BC iniciais, carteira, reputação, progresso e terrenos.
- **Telemóvel in-game** — apps, navegador, Play Store, chamadas e vídeo-chamadas.
- **Cidadãos únicos** — rostos, roupa, sentar, correr e ganhar massa corporal.
- **Economia real** — mercado, empregos, táxis, stands de carros, publicidade e cofres.
- **Terrenos e construção** — compra lotes e constrói edifícios com persistência SQLite.
- **Igreja da Luz Divina** — sermão automático em pt-PT com legendas e assentos.
- **Táxi e polícia** — o táxi vem ter contigo; roubar carros gera perseguição.
- **Missões e corridas** — recompensas em BC, terrenos e desbloqueios por nível.
- **Presidência** — gated a 250 000 BC + 70 de reputação.
- **Agentes autónomos** — NPCs que respondem, vendem e fazem campanha.
- **Performance adaptativa** — presets Low/Medium/High/Ultra e deteção automática.
- **PWA + APK + installers** — joga no browser, telemóvel ou desktop.

## Stack

React 19 · TypeScript · Vite · Three.js / React Three Fiber · Express · Socket.IO ·
SQLite (`node:sqlite`, WAL) · Firebase Auth · Capacitor.

## Começar localmente

```bash
npm install
npm run dev
```

Abre **http://localhost:3000** (ou define `PORT`).

Opcional: copia `.env.example` para `.env.local` e define `GEMINI_API_KEY` para
as funcionalidades de IA.

### Build de produção

```bash
npm run build
npm start
```

## Deploy

| Alvo | Guia |
|---|---|
| Render (servidor + SQLite persistente) | [`DEPLOY-RENDER.md`](DEPLOY-RENDER.md) |
| Firebase Hosting (frontend) | [`DEPLOY-FIREBASE.md`](DEPLOY-FIREBASE.md) |
| APK Android | `.github/workflows/build-apk.yml` |
| Windows / Unix | `install-windows.bat`, `install-unix.sh`, `start-blue-world.bat` |

> Para um MMO sempre online, usa o plano **Starter** no Render e monta o disco
> em `/app/data` (Docker). O plano Free adormece e não tem disco persistente.

## Controlos

| Tecla | Ação |
|---|---|
| `W` / `S` | Andar à frente / atrás |
| `A` / `D` | Virar |
| `Shift` | Correr |
| `Espaço` | Saltar |
| `E` | Interagir / entrar |
| `C` | Sentar / levantar |
| `Esc` | Menu |

Telemóvel: joystick virtual + botões de ação.

### Dispositivo e orientação (detetores automáticos)

- O jogo **deteta automaticamente** o dispositivo usado (telemóvel / tablet / desktop),
  o sistema operativo, tipo de toque e orientação (`src/game3d/deviceProfile.ts`).
- Em **telemóvel em retrato** aparece o ecrã de orientação:
  - **📱 Ativar ecrã horizontal** — pede ecrã inteiro e tenta bloquear a orientação
    em landscape (`screen.orientation.lock`); se o browser não permitir, pede para rodar;
  - **Continuar em retrato** — dispensa o aviso (o jogo fica adaptado em retrato).
- O layout (HUD, dock de ações, mapa, tracker, D-pad) adapta-se sozinho:
  retrato → minimapa compacto, tracker abaixo do HUD, quick rail no rodapé;
  landscape → layout normal.
- A câmara 3D adapta o **FOV** conforme o dispositivo/orientação (portrait ≈ 76°).
- Podes voltar a este ecrã a qualquer momento pelo menu **☰ → 📱 Orientação / Ecrã**.

## Verificações automáticas

Com Chrome em `--remote-debugging-port=9222` e o servidor local a correr:

```bash
node scripts/church-check.mjs      # igreja: entrada, sermão, assento, saída
node scripts/action-check.mjs      # ações e movimento
node scripts/features-check.mjs    # missões, corridas, novo cidadão
node scripts/engine-v2-check.mjs   # SQLite, terrenos, construção, eventos
node scripts/prod-smoke.mjs        # smoke test ao deploy de produção
```

## Estrutura

```
server/            API, Socket.IO, autenticação, economia, engine SQLite
src/game3d/        cena 3D, jogador, agentes, carros, igreja, táxi, polícia
src/components/    HUD, modais e telemóvel
src/context/       estado global do jogo
src/data/          dados iniciais (cidades, NPCs, eventos, anúncios)
scripts/           testes e ferramentas
```

---

Feito com azul, código e muita ambição. 💙
