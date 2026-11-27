# Blue World no telemóvel — PWA e APK

O Blue World já funciona como **PWA** (instalável no telemóvel) e inclui um
projeto **Capacitor/Android** para gerar um **APK**.

## 1. Instalar como PWA (mais rápido)

### Android / Chrome
1. Abre o Blue World no Chrome.
2. Toca no menu **⋮** → **Instalar aplicação** (ou no aviso “Blue World no telemóvel”).
3. Confirma. O ícone aparece no ecrã inicial.

### iPhone / iPad
1. Abre o Blue World no Safari.
2. Toca em **Partilhar** → **Adicionar ao Ecrã Principal**.
3. Confirma.

O manifest inclui atalhos para **Mensagens**, **Amigos** e **Chamadas**
(`/?phone=messages`, `/?phone=friends`, `/?phone=calls`).

## 2. Gerar o APK no GitHub Actions (recomendado)

O repositório tem o workflow `.github/workflows/build-apk.yml` (e o antigo
`android-apk.yml`).

1. Envia o projeto para o GitHub.
2. Em **Actions** → **Build Blue World APK** → **Run workflow**.
3. Quando terminar, descarrega o artefacto **blue-world-apk**.
4. Instala o `app-debug.apk` no Android (é preciso permitir “instalar de
   fontes desconhecidas”).

## 3. Compilar localmente (Android Studio)

Requisitos:
- Node.js 20+
- Java 21 (JDK)
- Android Studio + Android SDK 35
- Variáveis `ANDROID_HOME` / `ANDROID_SDK_ROOT` configuradas

```bash
npm install
npm run build
npm run cap:add
npm run cap:sync
npm run cap:open
```

> Se o `npx cap` não encontrar o executável, usa os scripts acima: eles
> chamam `node node_modules/@capacitor/cli/bin/capacitor` diretamente.

No Android Studio: **Build → Build Bundle(s)/APK(s) → Build APK(s)**.

Ou pela linha de comandos:

```bash
cd android
./gradlew assembleDebug
```

APK gerado em:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## 4. Ligar o APK ao servidor Blue World

O APK pode funcionar de duas formas:

### A) Assets locais + servidor remoto (recomendado)

O build web fica dentro do APK (arranque rápido) e fala com o servidor através
de `VITE_SERVER_URL`:

```bash
# PowerShell
$env:VITE_SERVER_URL="https://o-teu-servidor-blue-world.com"
npm run build
npm run cap:sync
```

O mesmo se aplica ao workflow: define a variável no passo `Build web app` ou
como variável do repositório.

### B) Carregar o site remoto dentro do APK

Edita `capacitor.config.json` e adiciona o URL do servidor:

```json
{
  "server": {
    "androidScheme": "https",
    "url": "https://o-teu-servidor-blue-world.com"
  }
}
```

Assim o APK abre o site online (precisa de internet). Para desenvolvimento
local usa `http://10.0.2.2:3000` no emulador Android.

> O servidor tem CORS aberto por omissão (`ALLOWED_ORIGINS=*`). Em produção
> podes restringir aos domínios do site e da app.

## 5. Assinar um APK de release

O APK do workflow é **debug** (instalável para testes). Para publicar:

```bash
keytool -genkey -v -keystore blueworld.keystore -alias blueworld \
  -keyalg RSA -keysize 2048 -validity 10000
```

Cria `android/keystore.properties` (não commitar) e configura
`android/app/build.gradle` com o keystore. Depois:

```bash
cd android
./gradlew assembleRelease
```

## 6. Estrutura relevante

- `capacitor.config.json` — configuração da app Android.
- `public/manifest.json` — manifest PWA com atalhos.
- `public/sw.js` — service worker (cache offline).
- `src/components/PwaInstallPrompt.tsx` — convite de instalação.
- `src/config/server.ts` — URL do servidor para APK/PWA.
- `.github/workflows/build-apk.yml` — build automático do APK.

## 7. Instaladores rápidos (novo)

### Windows / PC
Duplo clique em `install-windows.bat`. Instala dependências, compila e cria
o atalho «Blue World» no Ambiente de Trabalho e no menu Iniciar.
O atalho arranca o servidor e abre o jogo em `http://localhost:3100`.

### macOS / Linux
`bash install-unix.sh` e depois `./start-blue-world.sh`.

### Qualidade gráfica
No menu ☰ → **Gráficos**, escolhe entre Baixo / Médio / Alto / Ultra.
O motor usa oclusão ambiente (N8AO), raios solares (GodRays), bloom,
profundidade de campo, aberração cromática e grão — ativados progressivamente
conforme o nível. O nível é guardado no dispositivo.

## Notas

- As **chamadas de voz** usam WebRTC; no APK é preciso permitir microfone
  (o Capacitor/Android pede a permissão na primeira chamada).
- As **mensagens** ficam guardadas no servidor (`data/social.json`) e chegam
  quando o destinatário volta a ligar-se.
- O atendimento de interiores é automático e não bloqueia o movimento.
