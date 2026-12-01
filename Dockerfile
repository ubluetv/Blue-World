# ——— Blue World: imagem de produção ———
FROM node:24-bookworm-slim AS build

WORKDIR /app

# Instala dependências (inclui devDependencies para o build do Vite)
COPY package*.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

# ——— Imagem final (só o necessário para correr) ———
FROM node:24-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

# Servidor + build estático
COPY --from=build /app/server.ts ./server.ts
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
COPY --from=build /app/firebase-applet-config.json ./firebase-applet-config.json
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY --from=build /app/vite.config.ts ./vite.config.ts

# Contas e sessões ficam num volume persistente
RUN mkdir -p /app/data
VOLUME ["/app/data"]

EXPOSE 3000
CMD ["npm", "start"]
