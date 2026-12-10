@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "criar-atalho.ps1"
pause
