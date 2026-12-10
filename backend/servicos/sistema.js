// Operações do próprio sistema.
import { registrar } from '../banco/auditoria.js';

export function encerrar() {
  registrar('encerrar', 'sistema', null);
  setTimeout(() => process.exit(0), 300);
}
