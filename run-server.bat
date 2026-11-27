@echo off
chcp 65001 >nul
title Blue World Server
cd /d "%~dp0"
set NODE_ENV=production
set PORT=3100
set DATA_DIR=%~dp0data
echo A iniciar Blue World em http://localhost:3100 ...
npm start
