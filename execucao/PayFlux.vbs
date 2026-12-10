' Modo servidor (alternativo ao PayFlux Desktop): inicia o servidor em segundo plano e abre uma janela de aplicativo do Edge.
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
sh.CurrentDirectory = fs.GetParentFolderName(fs.GetParentFolderName(WScript.ScriptFullName))
If sh.Run("cmd /c where node >nul 2>nul", 0, True) <> 0 Then
  MsgBox "O Node.js (versao 22.13 ou superior) nao esta instalado. Execute o instalar.ps1 da pasta execucao, conforme o arquivo PASSO-A-PASSO.txt.", 48, "PayFlux"
  WScript.Quit
End If
sh.Run "cmd /c node --disable-warning=ExperimentalWarning backend\servidor.js >> bd\servidor.log 2>&1", 0, False
WScript.Sleep 2000
edge = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe"
If fs.FileExists(edge) Then
  sh.Run """" & edge & """ --app=http://localhost:3000 --user-data-dir=""" & sh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\PayFlux\janela""", 1, False
Else
  sh.Run "http://localhost:3000"
End If
