// Cofre de chaves em memória: a chave dos dados só existe enquanto há uma sessão aberta.
// Campos sensíveis (CPF, chave PIX) são gravados cifrados; o CPF tem um índice cego para garantir unicidade.
import { cifrar, decifrar, derivarSubchave, indiceCego } from './criptografia.js';
import { ErroNegocio } from '../erros.js';

const PREFIXO = 'v1.';
let chaves = null;

function exigirAberto() {
  if (!chaves) throw new ErroNegocio('Sessão expirada. Entre novamente.', 401);
  return chaves;
}

export const cofre = {
  aberto: () => chaves !== null,
  abrir(chaveDosDados) {
    chaves = { campos: derivarSubchave(chaveDosDados, 'payflux-campos'), indice: derivarSubchave(chaveDosDados, 'payflux-indice') };
  },
  fechar() {
    if (chaves) { chaves.campos.fill(0); chaves.indice.fill(0); }
    chaves = null;
  },
  cifrar(texto) {
    if (texto == null || texto === '') return null;
    return PREFIXO + cifrar(exigirAberto().campos, Buffer.from(String(texto), 'utf8')).toString('base64');
  },
  decifrar(valor) {
    if (!valor) return null;
    if (!valor.startsWith(PREFIXO)) return valor; // dado antigo ainda não protegido
    return decifrar(exigirAberto().campos, Buffer.from(valor.slice(PREFIXO.length), 'base64')).toString('utf8');
  },
  indice: (texto) => indiceCego(exigirAberto().indice, texto),
};
