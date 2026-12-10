// Senhas guardadas apenas como hash (scrypt com sal aleatório).
import crypto from 'node:crypto';

export function hashSenha(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  return `${sal}:${crypto.scryptSync(senha, sal, 64).toString('hex')}`;
}
export function confere(senha, guardado) {
  const [sal, h] = guardado.split(':');
  const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(senha, sal, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
