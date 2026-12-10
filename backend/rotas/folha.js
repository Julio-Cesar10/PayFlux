// Rotas da folha de pagamento.
import * as folha from '../servicos/folha.js';
import { folha as esquemas } from '../validacao/esquemas.js';

export function rotasDaFolha(r) {
  r.privada('GET', '/api/folhas', {}, () => folha.listar());
  r.privada('POST', '/api/folhas', { corpo: esquemas.abrir }, ({ corpo }) => folha.abrir(corpo));
  r.privada('GET', '/api/folhas/:id', {}, ({ params }) => folha.detalhar(params.id));
  r.privada('PUT', '/api/folhas/:id/dias', { corpo: esquemas.dias }, ({ params, corpo }) => folha.definirDias(params.id, corpo));
  r.privada('POST', '/api/folhas/:id/eventos', { corpo: esquemas.evento }, ({ params, corpo }) => folha.lancarEvento(params.id, corpo));
  r.privada('POST', '/api/eventos/:id/aprovar', { corpo: esquemas.aprovacao }, ({ params, corpo }) => folha.aprovarComissao(params.id, corpo));
  r.privada('DELETE', '/api/eventos/:id', {}, ({ params }) => folha.removerEvento(params.id));
  r.privada('POST', '/api/folhas/:id/calcular', {}, ({ params }) => folha.calcular(params.id));
  r.privada('POST', '/api/folhas/:id/fechar', {}, ({ params }) => folha.fechar(params.id));
  r.privada('POST', '/api/folhas/:id/reabrir', {}, ({ params }) => folha.reabrir(params.id));
  r.privada('POST', '/api/folhas/:id/itens/:item/pagar', { corpo: esquemas.pagamento }, ({ params, corpo }) => folha.registrarPagamento(params.id, params.item, corpo));
}
