@echo off
cd /d "%~dp0"
echo Feche o PayFlux antes de continuar.
powershell -NoProfile -ExecutionPolicy Bypass -File "redefinir-senha.ps1"
pause
