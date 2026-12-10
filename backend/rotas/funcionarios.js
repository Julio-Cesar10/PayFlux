// Rotas de funcionários.
import * as funcionarios from '../servicos/funcionarios.js';
import { funcionarios as esquemas } from '../validacao/esquemas.js';

export function rotasDeFuncionarios(r) {
  r.privada('GET', '/api/funcionarios', {}, () => funcionarios.listar());
  r.privada('GET', '/api/funcionarios/:id', {}, ({ params }) => funcionarios.obter(params.id));
  r.privada('POST', '/api/funcionarios', { corpo: esquemas.dados }, ({ corpo }) => funcionarios.criar(corpo));
  r.privada('PUT', '/api/funcionarios/:id', { corpo: esquemas.dados }, ({ params, corpo }) => funcionarios.atualizar(params.id, corpo));
}
