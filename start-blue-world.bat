@echo off
chcp 65001 >nul
title Blue World
cd /d "%~dp0"

echo Iniciando o servidor Blue World...
start "Blue World Server" /MIN cmd /c "set NODE_ENV=production&& set PORT=3100&& set DATA_DIR=%~dp0data&& npm start"

timeout /t 6 /nobreak >nul

echo A abrir o jogo...
start "" "http://localhost:3100"
echo.
echo Blue World a correr em http://localhost:3100
echo (O servidor continua visivel na barra de tarefas; fecha essa janela para parar.)
timeout /t 4 /nobreak >nul
