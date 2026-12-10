// Senhas guardadas apenas como hash (scrypt com sal aleatório). Aceita o formato antigo.
import crypto from 'node:crypto';
import { derivarChave } from './criptografia.js';

export function gerarHash(senha) {
  const sal = crypto.randomBytes(16);
  return `s2:${sal.toString('hex')}:${derivarChave(senha, sal).toString('hex')}`;
}

export function conferirSenha(senha, guardado) {
  const partes = guardado.split(':');
  const novo = partes[0] === 's2';
  const [salHex, hashHex] = novo ? partes.slice(1) : partes; // formato antigo: "sal:hash" (scrypt padrão, 64 bytes)
  const esperado = Buffer.from(hashHex, 'hex');
  const obtido = novo ? derivarChave(senha, Buffer.from(salHex, 'hex')) : crypto.scryptSync(senha, salHex, 64);
  return esperado.length === obtido.length && crypto.timingSafeEqual(esperado, obtido);
}
