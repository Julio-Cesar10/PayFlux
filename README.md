# PayFlux

Sistema de caixa, contas, folha de pagamento e estatísticas para uso interno.
Roda no Windows, de duas formas: como **aplicativo instalado** (mais simples) ou como **servidor local** aberto no navegador.

---

## Requisitos

| Forma de uso | O que precisa |
|---|---|
| Aplicativo instalado (Opção 1) | Windows 10/11 de 64 bits. **Não precisa** de Node.js. |
| Servidor local (Opção 2) | Windows 10/11 e Node.js **22.13 ou superior**. |

Todos os comandos abaixo são para o **PowerShell**.

---

## Opção 1: Instalar o aplicativo (recomendado)

### 1. Extrair o projeto

Se o arquivo `payflux.zip` estiver em Downloads:

```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\payflux.zip" -DestinationPath "$env:USERPROFILE\Documents" -Force
Get-ChildItem "$env:USERPROFILE\Documents\payflux" -Recurse -File | Unblock-File
```

### 2. Executar o instalador

```powershell
Start-Process "$env:USERPROFILE\Documents\payflux\dist-desktop\PayFlux-Instalador-1.0.0.exe" -Wait
```

O instalador cria atalhos na área de trabalho e no menu Iniciar.

> O Windows pode mostrar o aviso azul do SmartScreen ("editor desconhecido"), porque o instalador não é assinado.
> Clique em **Mais informações** e depois em **Executar assim mesmo**.

### Versão portátil (sem instalar)

```powershell
Start-Process "$env:USERPROFILE\Documents\payflux\dist-desktop\PayFlux-Portatil-1.0.0.exe"
```

### Onde ficam os dados

Os dados do aplicativo instalado ficam em `%APPDATA%\PayFlux\dados`, fora da pasta do programa.
Atualizar ou reinstalar o aplicativo não apaga esses dados.

---

## Opção 2: Rodar como servidor local (navegador)

### 1. Extrair o projeto

```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\payflux.zip" -DestinationPath "$env:USERPROFILE\Documents" -Force
Get-ChildItem "$env:USERPROFILE\Documents\payflux" -Recurse -File | Unblock-File
```

### 2. Instalar o Node.js (se ainda não tiver)

Verifique:

```powershell
node -v
npm -v
```

Se aparecer "não é reconhecido", instale:

```powershell
winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
```

Depois **feche o PowerShell e abra um novo**. O Windows só reconhece o `node` e o `npm` em janelas novas.
Sem o `winget`, baixe o instalador LTS em https://nodejs.org.

### 3. Preparar o sistema

```powershell
cd "$env:USERPROFILE\Documents\payflux"
powershell -ExecutionPolicy Bypass -File .\execucao\instalar.ps1
```

O script verifica o Node.js, protege a pasta de dados, cria o atalho PayFlux na área de trabalho e roda um teste rápido.

### 4. Iniciar

```powershell
cd "$env:USERPROFILE\Documents\payflux"
Start-Process "http://localhost:3000"
npm start
```

Mantenha a janela do PowerShell **aberta** enquanto usa o sistema. Para encerrar, pressione `Ctrl + C`.

Também é possível iniciar pelo atalho **PayFlux** da área de trabalho ou com `.\execucao\iniciar.bat`.

Os dados ficam em `bd\dados`, dentro da pasta do projeto.

---

## Primeiro acesso

1. Abra o sistema (aplicativo ou http://localhost:3000).
2. Crie o **login** e a **senha** do administrador.
3. O sistema mostra um **código de recuperação** no formato `ABCDE-FGHIJ-KLMNO-PQRST`.

> **Anote o código de recuperação** (papel, foto ou gerenciador de senhas) e guarde-o em lugar seguro.
> Os dados sensíveis (CPF, chave PIX, backups) são cifrados com uma chave protegida pela senha e pelo código.
> **Sem a senha e sem o código, não é possível recuperar os dados.**

---

## Esqueci a senha

Com o código de recuperação em mãos, rode:

```powershell
cd "$env:USERPROFILE\Documents\payflux"
powershell -ExecutionPolicy Bypass -File .\execucao\redefinir-senha.ps1
```

O script pede o código e a nova senha (mínimo de 8 caracteres). Os dados são mantidos.

Se você usa o **aplicativo instalado**, aponte para a pasta de dados dele antes de rodar o script:

```powershell
$env:PAYFLUX_DATA = "$env:APPDATA\PayFlux\dados"
```

### Perdi a senha e o código

Não há como recuperar os dados antigos. Para recomeçar, guarde a pasta antiga como cópia e inicie de novo (o sistema pedirá um novo login e gerará um novo código):

```powershell
# Servidor local
Rename-Item "$env:USERPROFILE\Documents\payflux\bd\dados" "dados-antigo"

# Aplicativo instalado (feche o PayFlux antes)
Rename-Item "$env:APPDATA\PayFlux\dados" "dados-antigo"
```

Não apague a pasta `dados-antigo`: se o código aparecer depois, basta renomeá-la de volta para `dados`.

---

## Instalar em um PC novo mantendo os dados

1. No PC antigo, **feche o PayFlux** e copie a pasta de dados (`%APPDATA%\PayFlux\dados` ou `bd\dados`) para um pendrive.
2. No PC novo, instale o aplicativo (Opção 1) e abra uma vez.
3. Feche o PayFlux e copie os dados:

```powershell
$destino = "$env:APPDATA\PayFlux\dados"
New-Item -ItemType Directory -Path $destino -Force | Out-Null
Copy-Item "E:\dados\*" -Destination $destino -Recurse -Force
```

Troque `E:\dados` pelo caminho da pasta copiada. O login, a senha e o código de recuperação continuam os mesmos.

---

## Problemas comuns

| Erro | Solução |
|---|---|
| `npm : O termo 'npm' não é reconhecido` | O Node.js não está instalado ou o PowerShell não foi reaberto. Veja a Opção 2, passo 2. |
| `Não é possível localizar o caminho ... payflux` | O zip não foi extraído nessa pasta. Confira onde está a pasta com `Get-ChildItem "$env:USERPROFILE" -Recurse -Directory -Filter payflux`. |
| Windows bloqueia o instalador | Clique em **Mais informações** e **Executar assim mesmo**. |
| Scripts `.ps1` bloqueados | Rode com `powershell -ExecutionPolicy Bypass -File .\caminho\do\script.ps1`. |
| A porta 3000 já está em uso | Feche outras janelas do PayFlux e inicie novamente. |

---

## Comandos úteis para desenvolvedores

```powershell
npm start               # inicia o servidor em http://localhost:3000
npm test                # roda os testes da API
npm run build           # gera o frontend
npm run redefinir-senha # redefine a senha com o código de recuperação
npm run desktop         # abre o aplicativo desktop (Electron)
npm run desktop:build   # gera o instalador do Windows
```

---

## Estrutura do projeto

```
payflux/
├── backend/      API e regras de negócio
├── frontend/     interface do sistema
├── desktop/      aplicativo desktop (Electron)
├── bd/           banco de dados (modo servidor)
├── execucao/     scripts de instalação, atalho e redefinição de senha
├── docs/         documentação
└── dist-desktop/ instaladores do Windows
```
