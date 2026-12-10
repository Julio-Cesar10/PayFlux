// Servidor HTTP: aplica as proteções, encaminha /api para o roteador e o resto para a interface.
import http from 'node:http';
import { criarRoteador } from './roteador.js';
import { aplicarCabecalhosDeSeguranca, validarHost, validarOrigem } from './protecao.js';
import { enviarErro } from './resposta.js';
import { servirEstatico } from './estaticos.js';
import { registrarRotas } from '../rotas/index.js';

export function criarServidor() {
  const roteador = criarRoteador();
  registrarRotas(roteador);

  const servidor = http.createServer(async (req, res) => {
    try {
      validarHost(req);
      aplicarCabecalhosDeSeguranca(res);
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        validarOrigem(req);
        await roteador.despachar(req, res, url);
      } else {
        servirEstatico(req, res, url);
      }
    } catch (erro) {
      enviarErro(res, erro);
    }
  });
  servidor.headersTimeout = 15e3;
  servidor.requestTimeout = 60e3;
  return servidor;
}
