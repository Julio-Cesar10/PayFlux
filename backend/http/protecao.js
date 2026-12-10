// Proteções HTTP: host permitido (anti DNS rebinding), origem (anti CSRF) e cabeçalhos de segurança.
import { configuracao } from '../configuracao.js';
import { ErroNegocio } from '../erros.js';

const METODOS_SEGUROS = new Set(['GET', 'HEAD']);
const hostsPermitidos = () => new Set([`localhost:${configuracao.porta}`, `127.0.0.1:${configuracao.porta}`]);

export function validarHost(req) {
  if (!hostsPermitidos().has(req.headers.host)) throw new ErroNegocio('Acesso não permitido.', 421);
}

// Ações que alteram dados só valem se vierem da própria interface do PayFlux.
export function validarOrigem(req) {
  if (METODOS_SEGUROS.has(req.method)) return;
  if (req.headers['x-requested-with'] !== 'PayFlux') throw new ErroNegocio('Requisição não permitida.', 403);
  const origem = req.headers.origin;
  if (origem && origem !== `http://${req.headers.host}`) throw new ErroNegocio('Origem não permitida.', 403);
}

const CABECALHOS_DE_SEGURANCA = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export function aplicarCabecalhosDeSeguranca(res) {
  for (const [nome, valor] of Object.entries(CABECALHOS_DE_SEGURANCA)) res.setHeader(nome, valor);
}
