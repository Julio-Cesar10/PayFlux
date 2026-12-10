# Cria o atalho "PayFlux" (com o símbolo PF) na área de trabalho e nesta pasta.
$execucao = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = Split-Path -Parent $execucao
$ws = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
foreach ($destino in @($desktop, $execucao)) {
  $l = $ws.CreateShortcut((Join-Path $destino 'PayFlux.lnk'))
  $l.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
  $l.Arguments = '"' + (Join-Path $execucao 'PayFlux.vbs') + '"'
  $l.WorkingDirectory = $raiz
  $l.IconLocation = (Join-Path $raiz 'frontend\public\payflux.ico')
  $l.Description = 'PayFlux'
  $l.Save()
}
Write-Host "Atalho PayFlux criado na area de trabalho."
