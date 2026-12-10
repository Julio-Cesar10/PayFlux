// Acesso ao banco embutido (SQLite nativo do Node.js): um único arquivo em bd/dados/payflux.db.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// Estrutura e dados iniciais ficam na pasta bd/; o arquivo do banco fica em bd/dados/.
export const DADOS = process.env.PAYFLUX_DATA || path.join(RAIZ, 'bd', 'dados');
mkdirSync(DADOS, { recursive: true });
export const ARQUIVO_DB = path.join(DADOS, 'payflux.db');

export let db;

const pad = (n) => String(n).padStart(2, '0');
export function agora() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
export const hoje = () => agora().slice(0, 10);

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const get = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);
export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function log(acao, entidade, id, detalhes) {
  run('INSERT INTO auditoria(quando,acao,entidade,entidade_id,detalhes) VALUES(?,?,?,?,?)',
    agora(), acao, entidade, id ?? null, typeof detalhes === 'string' ? detalhes : JSON.stringify(detalhes ?? {}));
}

export function abrir() {
  db = new DatabaseSync(ARQUIVO_DB);
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(readFileSync(path.join(RAIZ, 'bd', 'schema.sql'), 'utf8'));
  db.exec(readFileSync(path.join(RAIZ, 'bd', 'dados-iniciais.sql'), 'utf8'));
  return db;
}
export function fechar() { try { db.close(); } catch { /* já fechado */ } }
