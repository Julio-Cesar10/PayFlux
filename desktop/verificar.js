// Confere se o Electron instalado traz o SQLite embutido do Node.js (necessário para o banco do PayFlux).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const caminhoDoElectron = createRequire(import.meta.url)('electron');
const teste = "const { DatabaseSync } = require('node:sqlite'); new DatabaseSync(':memory:').exec('SELECT 1'); console.log('OK: SQLite embutido disponível no Electron (Node ' + process.versions.node + ')');";
const r = spawnSync(caminhoDoElectron, ['-e', teste], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8' });
console.log((r.stdout || r.stderr || 'Sem resposta do Electron.').trim());
process.exit(r.status ?? 1);
