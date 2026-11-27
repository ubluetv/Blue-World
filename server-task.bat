@echo off
chcp 65001 >nul
cd /d "%~dp0"
set NODE_ENV=production
set PORT=3100
set DATA_DIR=%~dp0data
node --import tsx server.ts >> server-task.log 2>&1
