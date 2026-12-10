// Backup criptografado (AES-256-GCM, chave derivada de uma frase informada pelo gestor). O banco nunca sai em texto aberto.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { configuracao } from '../configuracao.js';
import { arquivoDoBanco, abrir, copiarPara, fechar } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { aleatorio, cifrar, decifrar, derivarChave } from '../seguranca/criptografia.js';
import { ErroNegocio, exigir } from '../erros.js';

const ASSINATURA = Buffer.from('PFBK1');
const CABECALHO_SQLITE = 'SQLite format 3';
const temporario = (sufixo) => path.join(configuracao.pastaDados, `tmp-${process.pid}-${Date.now()}.${sufixo}`);

export function exportar(frase) {
  const arquivo = temporario('copia');
  try {
    copiarPara(arquivo);
    const sal = aleatorio(16);
    const pacote = cifrar(derivarChave(frase, sal), gzipSync(readFileSync(arquivo)));
    registrar('exportar', 'backup', null, { bytes: pacote.length });
    return Buffer.concat([ASSINATURA, sal, pacote]);
  } finally { rmSync(arquivo, { force: true }); }
}

function decifrarBackup(conteudo, frase) {
  exigir(conteudo.length > ASSINATURA.length + 60 && conteudo.subarray(0, ASSINATURA.length).equals(ASSINATURA), 'Arquivo de backup inválido.');
  const sal = conteudo.subarray(ASSINATURA.length, ASSINATURA.length + 16);
  try { return gunzipSync(decifrar(derivarChave(frase, sal), conteudo.subarray(ASSINATURA.length + 16))); }
  catch { throw new ErroNegocio('Frase incorreta ou arquivo de backup adulterado.'); }
}

function exigirBancoValido(arquivo) {
  let banco;
  try {
    banco = new DatabaseSync(arquivo);
    const tabelas = banco.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name);
    exigir(['caixas', 'usuarios', 'lancamentos'].every((t) => tabelas.includes(t)), 'O backup não parece ser do PayFlux.');
  } catch (erro) {
    if (erro instanceof ErroNegocio) throw erro;
    throw new ErroNegocio('Backup inválido.');
  } finally { try { banco?.close(); } catch { /* ignora */ } }
}

function manterApenasUltimasCopias(quantidade = 3) {
  const copias = readdirSync(configuracao.pastaDados).filter((n) => n.startsWith('payflux.db.antes-')).sort();
  for (const antiga of copias.slice(0, -quantidade)) rmSync(path.join(configuracao.pastaDados, antiga), { force: true });
}

export function importar(conteudo, frase) {
  const banco = decifrarBackup(conteudo, frase);
  exigir(banco.subarray(0, CABECALHO_SQLITE.length).toString() === CABECALHO_SQLITE, 'Arquivo de backup inválido.');
  const candidato = temporario('candidato');
  try {
    writeFileSync(candidato, banco);
    exigirBancoValido(candidato);
  } catch (erro) { rmSync(candidato, { force: true }); throw erro; }
  fechar();
  try {
    copyFileSync(arquivoDoBanco, `${arquivoDoBanco}.antes-${Date.now()}`); // guarda os dados atuais, por segurança
    for (const extra of ['-wal', '-shm']) rmSync(arquivoDoBanco + extra, { force: true });
    copyFileSync(candidato, arquivoDoBanco);
  } finally {
    rmSync(candidato, { force: true });
    abrir();
  }
  manterApenasUltimasCopias();
  registrar('importar', 'backup', null, { bytes: conteudo.length });
}
