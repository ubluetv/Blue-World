<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/a2ea5752-91da-48d3-bc63-d20a1341428a

## Run Locally

**Prerequisites:**  Node.js (>=20) and (optional) Redis for multiplayer scaling.

1. Install dependencies:
   `npm install --legacy-peer-deps`
2. Copy environment template:
   `cp .env.example .env.local`
3. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
4. (Optional) Start Redis: `redis-server` or `docker compose up redis`
5. Run the app:
   `npm run dev`

## Multiplayer & Global Deployment

- Real-time multiplayer via Socket.IO with Redis pub/sub for horizontal scaling.
- Health: `GET /api/health`  •  Metrics: `GET /api/metrics` (Prometheus)
- Online players: `GET /api/players`
- Global deploy: `docker compose up -d` (app + redis + nginx load balancer)
- CI/CD: `.github/workflows/deploy.yml`

## 3D Plugin System

Plugins live in `src/plugins/`. Implement `BlueWorldPlugin` and register via `pluginManager.register()`. Example: `FloatingOrbsPlugin`.
