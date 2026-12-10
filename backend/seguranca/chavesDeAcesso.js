// Chave dos dados e código de recuperação. Ficam gravados apenas protegidos (cifrados) na tabela "cofre".
import { aleatorio, protegerComSegredo, abrirComSegredo } from './criptografia.js';

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const criarChaveDosDados = () => aleatorio(32);

// 20 caracteres em 4 grupos (100 bits). Mostrado ao gestor uma única vez.
export function criarCodigoDeRecuperacao() {
  const bytes = aleatorio(20);
  const letras = Array.from(bytes, (b) => ALFABETO[b % 32]).join('');
  return letras.match(/.{5}/g).join('-');
}
export const normalizarCodigo = (codigo) => String(codigo ?? '').toUpperCase().replace(/[^A-Z2-7]/g, '');

export const protegerChave = (segredo, chave) => protegerComSegredo(segredo, chave).toString('base64');
export const abrirChave = (segredo, protegida) => abrirComSegredo(segredo, Buffer.from(protegida, 'base64'));
