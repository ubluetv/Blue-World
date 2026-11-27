@echo off
chcp 65001 >nul
title Blue World Watchdog
cd /d "%~dp0"

:loop
echo [%date% %time%] A arrancar Blue World...
set NODE_ENV=production
set PORT=3100
set DATA_DIR=%~dp0data
node --import tsx server.ts >> watchdog.log 2>&1
echo [%date% %time%] Servidor parou. A reiniciar em 5s... >> watchdog.log
timeout /t 5 /nobreak >nul
goto loop
