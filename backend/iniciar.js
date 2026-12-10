// Inicia o PayFlux (banco + servidor local). Usado pela linha de comando (servidor.js) e pelo aplicativo desktop.
import { configuracao } from './configuracao.js';
import { abrir } from './banco/conexao.js';
import { criarServidor } from './http/aplicacao.js';

export function iniciarServidor() {
  abrir();
  const servidor = criarServidor();
  return new Promise((resolver, rejeitar) => {
    servidor.once('error', rejeitar);
    servidor.listen(configuracao.porta, configuracao.host, () => resolver({ servidor, porta: configuracao.porta }));
  });
}
