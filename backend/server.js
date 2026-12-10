// Servidor local do PayFlux: aceita conexões apenas da própria máquina (127.0.0.1).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { abrir, get, run, log } from './db.js';
import { hashSenha, confere } from './senha.js';
import { rotas, ErroHttp, exportarBackup, importarBackup } from './rotas.js';

const PORTA = Number(process.env.PORT || 3000);
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'dist');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const sessoes = new Set();

abrir();

const cookieSessao = (req) => /(?:^|;\s*)pf=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
const logado = (req) => sessoes.has(cookieSessao(req));
const json = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

function lerCorpo(req, limite) {
  return new Promise((ok, falha) => {
    const partes = []; let total = 0;
    req.on('data', (c) => { total += c.length; if (total > limite) { falha(new ErroHttp('Arquivo muito grande.', 413)); req.destroy(); } else partes.push(c); });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', falha);
  });
}

async function api(req, res, url) {
  const rota = url.pathname;
  const aberta = rota.startsWith('/api/auth/');
  if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw new ErroHttp('Origem não permitida.', 403);

  if (rota === '/api/auth/estado') return json(res, 200, { configurado: !!get('SELECT 1 x FROM usuarios'), logado: logado(req) });
  if (rota === '/api/auth/configurar' && req.method === 'POST') {
    if (get('SELECT 1 x FROM usuarios')) throw new ErroHttp('O administrador já foi configurado.', 409);
    const { login, senha } = JSON.parse((await lerCorpo(req, 1e5)).toString() || '{}');
    if (!login?.trim() || !senha || senha.length < 6) throw new ErroHttp('Informe login e uma senha de pelo menos 6 caracteres.');
    run('INSERT INTO usuarios(login,senha_hash) VALUES(?,?)', login.trim(), hashSenha(senha)); log('criar', 'usuario', 1, { login: login.trim() });
    return json(res, 200, { ok: true });
  }
  if (rota === '/api/auth/login' && req.method === 'POST') {
    const { login, senha } = JSON.parse((await lerCorpo(req, 1e5)).toString() || '{}');
    const u = get('SELECT * FROM usuarios WHERE login=?', login ?? '');
    if (!u || !confere(senha ?? '', u.senha_hash)) throw new ErroHttp('Login ou senha incorretos.', 401);
    const t = crypto.randomBytes(24).toString('hex'); sessoes.add(t);
    res.setHeader('Set-Cookie', `pf=${t}; HttpOnly; SameSite=Strict; Path=/`);
    log('entrar', 'usuario', u.id, {});
    return json(res, 200, { ok: true });
  }
  if (rota === '/api/auth/logout') { sessoes.delete(cookieSessao(req)); res.setHeader('Set-Cookie', 'pf=; Max-Age=0; Path=/'); return json(res, 200, { ok: true }); }
  if (rota === '/api/auth/senha' && req.method === 'POST') {
    if (!logado(req)) throw new ErroHttp('Faça login para continuar.', 401);
    const { atual, nova } = JSON.parse((await lerCorpo(req, 1e5)).toString() || '{}');
    const u = get('SELECT * FROM usuarios ORDER BY id LIMIT 1');
    if (!confere(atual ?? '', u.senha_hash)) throw new ErroHttp('A senha atual está incorreta.', 403);
    if (!nova || nova.length < 6) throw new ErroHttp('A nova senha precisa ter pelo menos 6 caracteres.');
    run('UPDATE usuarios SET senha_hash=? WHERE id=?', hashSenha(nova), u.id); log('alterar', 'usuario', u.id, { senha: 'alterada' });
    return json(res, 200, { ok: true });
  }
  if (!aberta && !logado(req)) throw new ErroHttp('Faça login para continuar.', 401);

  if (rota === '/api/sistema/encerrar' && req.method === 'POST') { log('encerrar', 'sistema', null, {}); json(res, 200, { ok: true }); return setTimeout(() => process.exit(0), 300); }
  if (rota === '/api/backup' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="payflux-backup-${new Date().toISOString().slice(0, 10)}.db"` });
    return res.end(exportarBackup());
  }
  if (rota === '/api/backup/importar' && req.method === 'POST') { importarBackup(await lerCorpo(req, 500e6)); return json(res, 200, { ok: true }); }

  for (const [metodo, re, handler] of rotas) {
    if (metodo !== req.method) continue;
    const m = re.exec(rota);
    if (!m) continue;
    const bruto = ['POST', 'PUT', 'DELETE'].includes(req.method) ? (await lerCorpo(req, 5e6)).toString() : '';
    let body = {};
    try { body = bruto ? JSON.parse(bruto) : {}; } catch { throw new ErroHttp('Dados inválidos.'); }
    return json(res, 200, handler({ params: m.groups ?? {}, query: Object.fromEntries(url.searchParams), body }) ?? { ok: true });
  }
  throw new ErroHttp('Rota não encontrada.', 404);
}

function estatico(req, res, url) {
  let arq = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
  if (!arq.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(arq) || fs.statSync(arq).isDirectory()) arq = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(arq).pipe(res);
}

export const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url); else estatico(req, res, url);
  } catch (e) {
    if (!(e instanceof ErroHttp)) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { erro: e instanceof ErroHttp ? e.message : 'Erro interno. Tente novamente.' });
  }
});

servidor.on('error', (e) => { if (e.code === 'EADDRINUSE') { console.log(`O PayFlux já está em execução em http://localhost:${PORTA}.`); process.exit(0); } throw e; });
servidor.listen(PORTA, '127.0.0.1', () => console.log(`PayFlux em funcionamento: http://localhost:${PORTA}  (Ctrl+C para encerrar)`));
