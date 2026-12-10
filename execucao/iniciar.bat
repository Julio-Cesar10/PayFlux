@echo off
chcp 65001 >nul
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js 22.13 ou superior nao esta instalado. Veja o arquivo PASSO-A-PASSO.txt.
  pause
  exit /b 1
)
echo Iniciando o PayFlux... mantenha esta janela aberta durante o uso.
start "" http://localhost:3000
node --disable-warning=ExperimentalWarning backend\servidor.js
pause
