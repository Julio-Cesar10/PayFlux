// PayFlux Desktop (Electron): abre o sistema em uma janela própria, sem navegador e sem instalar Node.js.
// O servidor local roda dentro deste processo, em uma porta livre e somente em 127.0.0.1.
import { app, BrowserWindow, dialog, Menu, session } from 'electron';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pastaDesktop = path.dirname(fileURLToPath(import.meta.url));
const iconeDoApp = path.join(pastaDesktop, '..', 'build', 'icon.png');
const COR_DE_FUNDO = '#140c08';

app.setName('PayFlux');
let janela = null;

function descobrirPortaLivre() {
  return new Promise((resolver, rejeitar) => {
    const teste = net.createServer();
    teste.once('error', rejeitar);
    teste.listen(0, '127.0.0.1', () => { const { port } = teste.address(); teste.close(() => resolver(port)); });
  });
}

function protegerNavegacao(conteudo, origem) {
  conteudo.setWindowOpenHandler(() => ({ action: 'deny' })); // nenhuma janela extra nem site externo
  conteudo.on('will-navigate', (evento, url) => { if (!url.startsWith(origem)) evento.preventDefault(); });
}

function criarJanela(porta) {
  const origem = `http://localhost:${porta}`;
  janela = new BrowserWindow({
    width: 1320, height: 840, minWidth: 1000, minHeight: 640, show: false, title: 'PayFlux', icon: iconeDoApp, backgroundColor: COR_DE_FUNDO, autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, devTools: !app.isPackaged },
  });
  protegerNavegacao(janela.webContents, origem);
  janela.once('ready-to-show', () => janela.show());
  janela.on('closed', () => { janela = null; });
  janela.loadURL(origem);
}

async function iniciar() {
  try {
    // Dados do cliente ficam na pasta do usuário do Windows (%APPDATA%\PayFlux\dados), fora do programa.
    process.env.PAYFLUX_DATA = path.join(app.getPath('userData'), 'dados');
    process.env.PORT = String(await descobrirPortaLivre());
    const { iniciarServidor } = await import('../backend/iniciar.js'); // importado só depois de definir as variáveis acima
    const { porta } = await iniciarServidor();
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_conteudo, _permissao, responder) => responder(false));
    criarJanela(porta);
  } catch (erro) {
    dialog.showErrorBox('PayFlux', `Não foi possível iniciar o sistema.\n\n${erro.message}`);
    app.quit();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit(); // já existe um PayFlux aberto
} else {
  app.on('second-instance', () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(iniciar);
}
