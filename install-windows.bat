@echo off
chcp 65001 >nul
title Blue World - Instalador para Windows
color 0B

echo.
echo  ============================================================
echo    BLUE WORLD - INSTALADOR PARA WINDOWS / PC
echo  ============================================================
echo.

cd /d "%~dp0"

echo [1/5] Verificando Node.js...
where node >nul 2>nul
if errorlevel 1 (
  echo  ERRO: Node.js nao encontrado.
  echo  Descarrega e instala em: https://nodejs.org
  pause
  exit /b 1
)
node --version

echo.
echo [2/5] Instalando dependencias...
call npm install
if errorlevel 1 ( echo ERRO ao instalar dependencias. & pause & exit /b 1 )

echo.
echo [3/5] Compilando o jogo...
call npm run build
if errorlevel 1 ( echo ERRO ao compilar. & pause & exit /b 1 )

echo.
echo [4/5] Criando atalho na Area de Trabalho...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Blue World.lnk');" ^
  "$s.TargetPath='cmd.exe';" ^
  "$s.Arguments='/c \"\"%~dp0start-blue-world.bat\"\"';" ^
  "$s.WorkingDirectory='%~dp0';" ^
  "$s.Description='Blue World - MMO 3D';" ^
  "$s.IconLocation='%~dp0public\icons\icon-512.png,0';" ^
  "$s.Save()"

echo.
echo [5/5] Criando menu Iniciar...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d=Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs';" ^
  "if(!(Test-Path $d)){New-Item -ItemType Directory -Path $d|Out-Null};" ^
  "$s=(New-Object -COM WScript.Shell).CreateShortcut((Join-Path $d 'Blue World.lnk'));" ^
  "$s.TargetPath='cmd.exe';" ^
  "$s.Arguments='/c \"\"%~dp0start-blue-world.bat\"\"';" ^
  "$s.WorkingDirectory='%~dp0';" ^
  "$s.IconLocation='%~dp0public\icons\icon-512.png,0';" ^
  "$s.Save()"

echo.
echo  ============================================================
echo    INSTALACAO CONCLUIDA!
echo    Usa o atalho "Blue World" no Ambiente de Trabalho.
echo    Tambem podes abrir: http://localhost:3100
echo  ============================================================
echo.
pause
