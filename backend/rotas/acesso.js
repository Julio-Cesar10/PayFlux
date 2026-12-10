// Rotas de acesso: primeiro cadastro, login, logout e troca de senha.
import * as autenticacao from '../servicos/autenticacao.js';
import { acesso } from '../validacao/esquemas.js';
import { cookieDeSessao, cookieExpirado, criar, encerrar } from '../http/sessoes.js';

export function rotasDeAcesso(r) {
  r.publica('GET', '/api/auth/estado', {}, ({ autenticado }) => ({ ...autenticacao.estado(), logado: autenticado }));

  r.publica('POST', '/api/auth/configurar', { corpo: acesso.configurar }, ({ corpo }) => autenticacao.configurar(corpo));

  r.publica('POST', '/api/auth/login', { corpo: acesso.entrar }, ({ corpo, definirCookie }) => {
    const resultado = autenticacao.entrar(corpo);
    definirCookie(cookieDeSessao(criar())); // novo token a cada login
    return { ok: true, ...resultado };
  });

  r.publica('POST', '/api/auth/logout', {}, ({ token, definirCookie }) => {
    if (token) encerrar(token);
    definirCookie(cookieExpirado());
  });

  r.privada('POST', '/api/auth/senha', { corpo: acesso.alterarSenha }, ({ corpo }) => autenticacao.alterarSenha(corpo));
}
