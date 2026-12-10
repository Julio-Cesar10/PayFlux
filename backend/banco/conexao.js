// Conexão com o banco embutido (SQLite nativo do Node.js) e funções de acesso.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { configuracao } from '../configuracao.js';
import { restringirAoUsuarioAtual } from '../seguranca/permissoes.js';
import { migrar } from './migracoes.js';

export const arquivoDoBanco = path.join(configuracao.pastaDados, 'payflux.db');

let conexao = null;
const comandos = new Map(); // comandos SQL preparados (reutilizados)

const lerSql = (nome) => readFileSync(path.join(configuracao.pastaSql, nome), 'utf8');

export function abrir() {
  mkdirSync(configuracao.pastaDados, { recursive: true });
  restringirAoUsuarioAtual(configuracao.pastaDados);
  conexao = new DatabaseSync(arquivoDoBanco);
  conexao.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=3000;');
  conexao.exec(lerSql('schema.sql'));
  migrar(conexao);
  conexao.exec(lerSql('indices.sql'));
  conexao.exec(lerSql('dados-iniciais.sql'));
}

export function fechar() {
  comandos.clear();
  try { conexao?.close(); } catch { /* já fechado */ }
  conexao = null;
}

function preparar(sql) {
  let comando = comandos.get(sql);
  if (!comando) { comando = conexao.prepare(sql); comandos.set(sql, comando); }
  return comando;
}

export const consultar = (sql, ...parametros) => preparar(sql).all(...parametros);
export const buscar = (sql, ...parametros) => preparar(sql).get(...parametros);
export function executar(sql, ...parametros) {
  const r = preparar(sql).run(...parametros);
  return { alteracoes: Number(r.changes), id: Number(r.lastInsertRowid) };
}

export function transacao(operacao) {
  conexao.exec('BEGIN');
  try { const resultado = operacao(); conexao.exec('COMMIT'); return resultado; }
  catch (erro) { conexao.exec('ROLLBACK'); throw erro; }
}

// Cópia consistente do banco (usada pelo backup). O arquivo temporário é apagado em seguida.
export function copiarPara(destino) {
  rmSync(destino, { force: true });
  conexao.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
}
