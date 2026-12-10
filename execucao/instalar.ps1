# Instalacao do PayFlux em um computador novo: confere o Node.js, protege a pasta de dados e cria o atalho.
# Execute na pasta do projeto:  powershell -ExecutionPolicy Bypass -File .\execucao\instalar.ps1
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

# 1) Node.js 22.13 ou superior
$versao = $null
try { $versao = [version]((node -v) -replace '^v', '' -replace '^(\d+\.\d+).*', '$1') } catch { }
if (-not $versao -or $versao -lt [version]'22.13') {
  Write-Host 'Node.js 22.13+ nao encontrado. Instalando a versao LTS pelo winget...'
  winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
  Write-Host 'Instalado. FECHE este PowerShell, abra outro e execute o instalar.ps1 novamente.'
  exit 0
}
Write-Host "Node.js $versao encontrado."

# 2) Pasta de dados acessivel somente ao usuario atual do Windows
$dados = Join-Path $raiz 'bd\dados'
New-Item -ItemType Directory -Path $dados -Force | Out-Null
icacls $dados /inheritance:r /grant:r "$($env:USERNAME):(OI)(CI)F" | Out-Null
Write-Host 'Pasta de dados protegida (somente o usuario atual tem acesso).'

# 3) Arquivos baixados da internet: remove a marca de bloqueio do Windows
Get-ChildItem $raiz -Recurse -File | Unblock-File

# 4) Atalho PayFlux (com o simbolo PF) na area de trabalho
& (Join-Path $PSScriptRoot 'criar-atalho.ps1')

# 5) Teste rapido do sistema (usa bancos temporarios; nao toca nos seus dados)
node --disable-warning=ExperimentalWarning backend\testes\api.teste.js
Write-Host ''
Write-Host 'Pronto! Abra o atalho PayFlux na area de trabalho.'
