// Rotas do caixa.
import * as caixa from '../servicos/caixa.js';
import { caixa as esquemas } from '../validacao/esquemas.js';

export function rotasDoCaixa(r) {
  r.privada('GET', '/api/caixa/atual', {}, () => caixa.atual());
  r.privada('GET', '/api/caixas', {}, () => caixa.historico());
  r.privada('GET', '/api/caixas/:id', {}, ({ params }) => caixa.detalhe(params.id));
  r.privada('POST', '/api/caixa/abrir', { corpo: esquemas.abrir }, ({ corpo }) => caixa.abrir(corpo));
  r.privada('POST', '/api/caixa/lancamentos', { corpo: esquemas.lancamento }, ({ corpo }) => caixa.lancar(corpo));
  r.privada('POST', '/api/caixa/lancamentos/:id/estornar', { corpo: esquemas.estorno }, ({ params, corpo }) => caixa.estornar(params.id, corpo));
  r.privada('POST', '/api/caixa/fechar', { corpo: esquemas.fechar }, ({ corpo }) => caixa.fechar(corpo));
}
