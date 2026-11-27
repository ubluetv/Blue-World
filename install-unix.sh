#!/usr/bin/env bash
# Blue World — instalador para macOS / Linux
# Uso: bash install-unix.sh
set -e
cd "$(dirname "$0")"

echo "============================================================"
echo "  BLUE WORLD - INSTALADOR PARA macOS / Linux"
echo "============================================================"

if ! command -v node >/dev/null 2>&1; then
  echo "ERRO: Node.js nao encontrado. Instala em https://nodejs.org"
  exit 1
fi
node --version

echo "[1/3] Instalando dependencias..."
npm install

echo "[2/3] Compilando o jogo..."
npm run build

echo "[3/3] Criando script de arranque..."
cat > start-blue-world.sh <<'EOF'
#!/usr/bin/env bash
cd "$(dirname "$0")"
NODE_ENV=production PORT=3100 DATA_DIR="$(pwd)/data" npm start &
SERVER_PID=$!
sleep 5
echo "Blue World em http://localhost:3100"
if command -v xdg-open >/dev/null 2>&1; then xdg-open http://localhost:3100; fi
if command -v open >/dev/null 2>&1; then open http://localhost:3100; fi
wait $SERVER_PID
EOF
chmod +x start-blue-world.sh

echo.
echo "INSTALACAO CONCLUIDA!"
echo "Arranca com: ./start-blue-world.sh"
echo "Depois abre: http://localhost:3100"
