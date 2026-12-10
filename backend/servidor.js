// Ponto de entrada em modo servidor (navegador): node backend/servidor.js
import { configuracao } from './configuracao.js';
import { iniciarServidor } from './iniciar.js';

try {
  await iniciarServidor();
  console.log(`PayFlux em funcionamento: http://localhost:${configuracao.porta}  (Ctrl+C para encerrar)`);
} catch (erro) {
  if (erro.code === 'EADDRINUSE') {
    console.log(`O PayFlux já está em execução em http://localhost:${configuracao.porta}.`);
    process.exit(0);
  }
  throw erro;
}
