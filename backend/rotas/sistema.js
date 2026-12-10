// Rotas do sistema: backup criptografado e encerramento.
import * as backup from '../servicos/backup.js';
import * as sistema from '../servicos/sistema.js';
import { Arquivo } from '../http/resposta.js';
import { encerrarTodas } from '../http/sessoes.js';
import { backup as esquemas } from '../validacao/esquemas.js';
import { campo, validarValor } from '../validacao/validador.js';

export function rotasDoSistema(r) {
  r.privada('POST', '/api/backup/exportar', { corpo: esquemas.exportar }, ({ corpo }) => {
    const hoje = new Date().toISOString().slice(0, 10);
    return new Arquivo(backup.exportar(corpo.frase), `payflux-backup-${hoje}.pfbackup`);
  });

  r.privada('POST', '/api/backup/importar', { corpo: 'bruto' }, ({ bytes, cabecalhos }) => {
    const frase = decodeURIComponent(String(cabecalhos['x-frase-backup'] ?? ''));
    validarValor(campo.texto({ min: 8, max: 200, preservar: true }), frase, 'Frase do backup');
    backup.importar(bytes, frase);
    encerrarTodas(); // o banco restaurado tem as próprias chaves: todos precisam entrar de novo
  });

  r.privada('POST', '/api/sistema/encerrar', {}, () => sistema.encerrar());
}
