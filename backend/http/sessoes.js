// Sessões do gestor: token aleatório, expiração por inatividade e por duração máxima.
// Quando não resta nenhuma sessão, as chaves do cofre são apagadas da memória.
import { randomBytes } from 'node:crypto';
import { configuracao } from '../configuracao.js';
import { cofre } from '../seguranca/cofre.js';

export const NOME_DO_COOKIE = 'pf';
const sessoes = new Map();

const valida = (s, agora) => agora - s.ultimoUso < configuracao.sessao.inatividadeMs && agora - s.criadaEm < configuracao.sessao.duracaoMaximaMs;

export function criar() {
  const token = randomBytes(32).toString('hex');
  sessoes.set(token, { criadaEm: Date.now(), ultimoUso: Date.now() });
  return token;
}

export function encerrar(token) {
  sessoes.delete(token);
  if (sessoes.size === 0) cofre.fechar();
}

export function encerrarTodas() { sessoes.clear(); cofre.fechar(); }

export function validar(token) {
  const sessao = token && sessoes.get(token);
  if (!sessao) return false;
  if (!valida(sessao, Date.now())) { encerrar(token); return false; }
  sessao.ultimoUso = Date.now();
  return true;
}

setInterval(() => {
  for (const [token, sessao] of sessoes) if (!valida(sessao, Date.now())) sessoes.delete(token);
  if (sessoes.size === 0) cofre.fechar();
}, 60e3).unref();

export const lerToken = (req) => /(?:^|;\s*)pf=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1];
export const cookieDeSessao = (token) => `${NOME_DO_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/`;
export const cookieExpirado = () => `${NOME_DO_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
