// Constantes de configuração do servidor. Nenhum segredo, domínio ou chave fica aqui.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const configuracao = Object.freeze({
  raiz,
  host: '127.0.0.1', // somente esta máquina
  porta: Number(process.env.PORT) || 3000,
  pastaDados: process.env.PAYFLUX_DATA || path.join(raiz, 'bd', 'dados'),
  pastaSql: path.join(raiz, 'bd'),
  pastaInterface: path.join(raiz, 'frontend', 'dist'),
  sessao: Object.freeze({ inatividadeMs: 30 * 60e3, duracaoMaximaMs: 12 * 3600e3 }),
  login: Object.freeze({ maximoFalhas: 5, bloqueioMs: 5 * 60e3 }),
  limites: Object.freeze({ corpoJson: 1e6, backup: 200e6 }),
  senhaMinima: 8,
});
