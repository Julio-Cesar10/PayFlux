// Leitura do corpo das requisições, com limite de tamanho.
import { ErroNegocio } from '../erros.js';

export function lerBytes(req, limite) {
  return new Promise((resolver, rejeitar) => {
    if (Number(req.headers['content-length'] ?? 0) > limite) return rejeitar(new ErroNegocio('Conteúdo grande demais.', 413));
    const partes = [];
    let total = 0;
    req.on('data', (parte) => {
      total += parte.length;
      if (total > limite) { req.destroy(); return rejeitar(new ErroNegocio('Conteúdo grande demais.', 413)); }
      partes.push(parte);
    });
    req.on('end', () => resolver(Buffer.concat(partes)));
    req.on('error', rejeitar);
    return undefined;
  });
}

export async function lerJson(req, limite) {
  const bytes = await lerBytes(req, limite);
  if (bytes.length === 0) return {};
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new ErroNegocio('Dados inválidos.'); }
}
