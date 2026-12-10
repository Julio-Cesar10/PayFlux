# Redefine a senha do administrador com o CODIGO DE RECUPERACAO (os dados sao mantidos).
# A senha e o codigo nao passam pela linha de comando: seguem por variaveis de ambiente apenas deste processo.
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$env:PAYFLUX_CODIGO = Read-Host 'Codigo de recuperacao (ex.: ABCDE-FGHIJ-KLMNO-PQRST)'
$segura = Read-Host 'Nova senha (minimo 8 caracteres)' -AsSecureString
$env:PAYFLUX_NOVA_SENHA = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura))
node --disable-warning=ExperimentalWarning backend\redefinir-senha.js
Remove-Item Env:PAYFLUX_CODIGO, Env:PAYFLUX_NOVA_SENHA -ErrorAction SilentlyContinue
