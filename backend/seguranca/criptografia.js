// Primitivas de criptografia (AES-256-GCM, scrypt, HKDF, HMAC). Nada aqui guarda chaves.
import crypto from 'node:crypto';

const PARAMETROS_SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export const aleatorio = (bytes) => crypto.randomBytes(bytes);
export const derivarChave = (segredo, sal) => crypto.scryptSync(segredo, sal, 32, PARAMETROS_SCRYPT);
export const derivarSubchave = (chave, finalidade) => Buffer.from(crypto.hkdfSync('sha256', chave, Buffer.alloc(0), finalidade, 32));
export const indiceCego = (chave, texto) => crypto.createHmac('sha256', chave).update(texto).digest('hex');

// Pacote cifrado: iv (12) + etiqueta de autenticação (16) + dados.
export function cifrar(chave, dados) {
  const iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv('aes-256-gcm', chave, iv);
  const cifrado = Buffer.concat([cifra.update(dados), cifra.final()]);
  return Buffer.concat([iv, cifra.getAuthTag(), cifrado]);
}

export function decifrar(chave, pacote) {
  const decifra = crypto.createDecipheriv('aes-256-gcm', chave, pacote.subarray(0, 12));
  decifra.setAuthTag(pacote.subarray(12, 28));
  return Buffer.concat([decifra.update(pacote.subarray(28)), decifra.final()]); // lança erro se adulterado ou chave errada
}

// Protege uma chave com um segredo (senha, código ou frase): sal (16) + pacote cifrado.
export function protegerComSegredo(segredo, chave) {
  const sal = crypto.randomBytes(16);
  return Buffer.concat([sal, cifrar(derivarChave(segredo, sal), chave)]);
}
export function abrirComSegredo(segredo, protegido) {
  return decifrar(derivarChave(segredo, protegido.subarray(0, 16)), protegido.subarray(16));
}
