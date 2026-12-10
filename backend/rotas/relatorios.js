// Rotas de relatórios e auditoria.
import * as auditoria from '../banco/auditoria.js';
import * as relatorios from '../servicos/relatorios.js';
import { consultas } from '../validacao/esquemas.js';
import { ErroNegocio } from '../erros.js';

export function rotasDeRelatorios(r) {
  r.privada('GET', '/api/relatorios/:tipo', { consulta: consultas.periodo }, ({ params, consulta }) => {
    if (!relatorios.tiposDeRelatorio.includes(params.tipo)) throw new ErroNegocio('Relatório inexistente.', 404);
    return relatorios.gerar(params.tipo, consulta);
  });
  r.privada('GET', '/api/auditoria', { consulta: consultas.auditoria }, ({ consulta }) => auditoria.listar({ de: consulta.de ?? undefined, ate: consulta.ate ?? undefined, acao: consulta.acao }));
}
