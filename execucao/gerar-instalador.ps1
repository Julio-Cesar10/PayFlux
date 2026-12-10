# Gera o PayFlux Desktop (instalador .exe) a partir do codigo. Execute UMA vez, em um PC com internet e Node.js 22.13+.
# Uso:  powershell -ExecutionPolicy Bypass -File .\execucao\gerar-instalador.ps1
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js nao encontrado. Rode antes:  powershell -ExecutionPolicy Bypass -File .\execucao\instalar.ps1'
}

Write-Host '1/4 Instalando as ferramentas de geracao (precisa de internet; pode demorar alguns minutos)...'
npm install
Write-Host '2/4 Compilando a interface...'
npm run build
Write-Host '3/4 Verificando o Electron...'
npm run desktop:verificar
Write-Host '4/4 Gerando o instalador...'
npm run desktop:build

$saida = Join-Path $raiz 'dist-desktop'
Write-Host ''
Write-Host "Pronto! Arquivos gerados em: $saida"
Get-ChildItem $saida -Filter 'PayFlux-*.exe' | ForEach-Object { Write-Host (' - ' + $_.Name + '  (' + [math]::Round($_.Length / 1MB) + ' MB)') }
explorer $saida
