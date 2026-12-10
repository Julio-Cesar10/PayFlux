# PayFlux — O Rei dos Salgados

Sistema financeiro de uso interno: caixa, contas a pagar e a receber (vendas a prazo), folha de pagamento (CLT e diaristas), estatísticas de vendas, relatórios, auditoria e backup. Roda em **um único computador**, com um único usuário (o gestor), sem internet.

**Instalação e uso:** veja `execucao/PASSO-A-PASSO.txt` (comandos do PowerShell). Há duas formas: **PayFlux Desktop** (aplicativo com instalador `.exe`, sem instalar Node.js no computador da loja) e **modo servidor** (a partir do zip, com Node.js).

## Identidade visual
Paleta da marca *O Rei dos Salgados*: preto (menu e login), amarelo-ouro (destaques e botões principais), vermelho (títulos e ações) e creme (fundo). O nome do sistema, PayFlux, aparece sob a logo. Cores e tamanhos ficam em `frontend/src/estilos/estilo.css` (variáveis no topo); logo, mascote e ícone em `frontend/public/` e `build/`.

## Arquitetura (camadas)
```
desktop/               aplicativo desktop (Electron): janela própria + servidor local em porta livre
build/                 ícones usados pelo instalador
backend/
  servidor.js          entrada em modo servidor (navegador)
  iniciar.js           abre o banco e inicia o servidor (usado também pelo desktop)
  configuracao.js      constantes (porta, pastas, tempos, limites)
  erros.js             erros previstos (viram respostas HTTP seguras)
  http/                aplicacao, roteador, protecao (host/origem/cabeçalhos), sessoes, estaticos, corpo, resposta
  rotas/               uma por assunto: só traduz HTTP para chamadas de serviço
  servicos/            regras de negócio (caixa, contas, folha, estatísticas, backup, autenticação...)
  dominio/             regras puras (cálculo da folha, datas), sem banco
  validacao/           motor de validação + esquemas de cada operação (validado no servidor)
  seguranca/           criptografia, cofre de chaves, senhas, limitador de tentativas, permissões
  banco/               conexão SQLite, migrações e auditoria
  testes/              teste de ponta a ponta (funcional + segurança)
frontend/src/
  App.jsx, main.jsx    estrutura e entrada
  paginas/             uma pasta por tela (login, painel, caixa, contas, funcionarios, folha, relatorios, configuracoes, auditoria)
  componentes/         peças reutilizáveis (Cartao, Tabela, Formulario, Modal, Selo, Icone)
  servicos/ hooks/ contextos/ utilitarios/ estilos/
bd/                    schema.sql, indices.sql, dados-iniciais.sql e dados/ (banco do cliente; não vai para o repositório)
execucao/              scripts de instalação/uso e PASSO-A-PASSO.txt
```
Fluxo: **rota → serviço → banco**. A rota valida o corpo com o esquema da operação; o serviço aplica as regras; o domínio calcula; o banco só guarda.

## Segurança
- **Banco fechado:** arquivo em `bd/dados/` com permissão restrita ao usuário do Windows; nunca é entregue pelo servidor; CPF e chave PIX ficam cifrados (AES-256-GCM); backups sempre cifrados com frase.
- **Chaves:** nenhuma chave, segredo ou domínio no código ou em arquivos. A chave dos dados é gerada na instalação, fica protegida pela senha e pelo código de recuperação e só existe em memória durante a sessão.
- **Controle de acesso:** tudo exige login (negação por padrão); sessão com token aleatório, cookie `HttpOnly` + `SameSite=Strict`, expira em 30 min sem uso (12 h no máximo); bloqueio de 5 min após 5 senhas erradas; cabeçalho de origem e conferência de host (contra CSRF e DNS rebinding); servidor só em `127.0.0.1`.
- **Validação no servidor:** todo dado é conferido (tipo, tamanho, formato, data real, CPF com dígitos verificadores, valores máximos, listas de opções, referências existentes) antes de qualquer regra; campos não previstos são descartados.
- **Navegador:** CSP restritiva (`default-src 'self'`), sem scripts ou fontes externas, sem mapas de código.

## Otimizações
SQLite em modo WAL com índices nas consultas frequentes, comandos SQL reutilizados, estatísticas com poucas consultas agrupadas, cálculo da folha sem consultas repetidas, arquivos da interface com gzip e cache por ETag.

## Regras que o gestor ajusta
Prazo máximo, juros e multa das vendas a prazo, FGTS, dedução do IRRF, tabelas de INSS/IRRF, formas de pagamento e categorias (em *Configurações*). As tabelas de encargos vêm com valores de exemplo (2025): confira com o contador.

## Para desenvolvedores
- Desktop: `npm run desktop` abre o aplicativo em desenvolvimento; `npm run desktop:build` gera o instalador em `dist-desktop/` (ou use `execucao/gerar-instalador.ps1`).
- `npm install` só é necessário para alterar a interface ou gerar o desktop. `npm run dev` recompila a cada alteração e inicia o servidor; `npm run build` gera `frontend/dist`; `npm start` inicia só o servidor; `npm test` roda o teste de ponta a ponta.
- O servidor usa apenas módulos nativos do Node.js 22.13+ (`http`, `node:sqlite`, `crypto`, `zlib`), sem dependências externas.
