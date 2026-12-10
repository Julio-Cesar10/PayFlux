// Entrega a interface compilada (frontend/dist) com compressão e cache por ETag. Só serve arquivos dessa pasta.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { configuracao } from '../configuracao.js';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
};
const COMPRIMIVEIS = new Set(['.html', '.js', '.css', '.svg', '.json']);
const raiz = path.resolve(configuracao.pastaInterface);
const modoDesenvolvimento = !!process.env.PAYFLUX_DEV;
const cache = new Map();

function carregar(relativo) {
  if (cache.has(relativo)) return cache.get(relativo);
  const arquivo = path.resolve(raiz, `.${relativo}`);
  if (!arquivo.startsWith(raiz + path.sep)) return null; // impede sair da pasta
  try { if (!statSync(arquivo).isFile()) return null; } catch { return null; }
  const extensao = path.extname(arquivo);
  const conteudo = readFileSync(arquivo);
  const entrada = {
    conteudo, tipo: TIPOS[extensao] ?? 'application/octet-stream',
    gzip: COMPRIMIVEIS.has(extensao) ? gzipSync(conteudo) : null,
    etag: `"${createHash('sha256').update(conteudo).digest('hex').slice(0, 24)}"`,
  };
  if (!modoDesenvolvimento) cache.set(relativo, entrada);
  return entrada;
}

export function servirEstatico(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  let caminho;
  try { caminho = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (caminho === '/') caminho = '/index.html';
  const entrada = carregar(caminho) ?? (path.extname(caminho) ? null : carregar('/index.html'));
  if (!entrada) { res.writeHead(404); return res.end(); }

  const cabecalhos = { 'Content-Type': entrada.tipo, ETag: entrada.etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === entrada.etag) { res.writeHead(304, cabecalhos); return res.end(); }
  const usarGzip = entrada.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  const corpo = usarGzip ? entrada.gzip : entrada.conteudo;
  res.writeHead(200, { ...cabecalhos, 'Content-Length': corpo.length, ...(usarGzip ? { 'Content-Encoding': 'gzip' } : {}) });
  return res.end(req.method === 'HEAD' ? undefined : corpo);
}
