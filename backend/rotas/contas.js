// Rotas de contas a pagar e a receber (vendas a prazo).
import * as pagar from '../servicos/contasPagar.js';
import * as receber from '../servicos/contasReceber.js';
import { contas } from '../validacao/esquemas.js';

export function rotasDeContas(r) {
  r.privada('GET', '/api/contas-pagar', {}, () => pagar.listar());
  r.privada('POST', '/api/contas-pagar', { corpo: contas.pagar }, ({ corpo }) => pagar.criar(corpo));
  r.privada('DELETE', '/api/contas-pagar/:id', {}, ({ params }) => pagar.excluir(params.id));
  r.privada('POST', '/api/contas-pagar/:id/pagar', { corpo: contas.baixaPagamento }, ({ params, corpo }) => pagar.pagar(params.id, corpo));

  r.privada('GET', '/api/contas-receber', {}, () => receber.listar());
  r.privada('POST', '/api/contas-receber', { corpo: contas.receber }, ({ corpo }) => receber.criar(corpo));
  r.privada('DELETE', '/api/contas-receber/:id', {}, ({ params }) => receber.excluir(params.id));
  r.privada('POST', '/api/contas-receber/:id/receber', { corpo: contas.baixaRecebimento }, ({ params, corpo }) => receber.receber(params.id, corpo));
}
