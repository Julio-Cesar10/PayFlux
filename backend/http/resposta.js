// Respostas HTTP padronizadas. Erros inesperados nunca revelam detalhes internos.
import { ErroNegocio, ErroValidacao } from '../erros.js';

export class Arquivo { constructor(conteudo, nome) { this.conteudo = conteudo; this.nome = nome; } }

export function enviarJson(res, status, dados, cabecalhos = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...cabecalhos });
  res.end(JSON.stringify(dados));
}

export function enviarArquivo(res, arquivo, cabecalhos = {}) {
  res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${arquivo.nome}"`, ...cabecalhos });
  res.end(arquivo.conteudo);
}

export function enviarErro(res, erro) {
  if (res.headersSent) return res.end();
  if (erro instanceof ErroNegocio) {
    return enviarJson(res, erro.status, { erro: erro.message, ...(erro instanceof ErroValidacao ? { detalhes: erro.detalhes } : {}) }, { 'Cache-Control': 'no-store' });
  }
  console.error('Erro inesperado:', erro?.message);
  return enviarJson(res, 500, { erro: 'Erro interno. Tente novamente.' }, { 'Cache-Control': 'no-store' });
}
