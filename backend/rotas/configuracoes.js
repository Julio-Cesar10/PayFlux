// Rotas de configuração: regras de vendas, formas de pagamento, categorias e encargos.
import * as configuracoes from '../servicos/configuracoes.js';
import { cadastros } from '../validacao/esquemas.js';

export function rotasDeConfiguracoes(r) {
  r.privada('GET', '/api/config', {}, () => configuracoes.listar());
  r.privada('PUT', '/api/config', { corpo: cadastros.regras }, ({ corpo }) => configuracoes.salvarRegras(corpo.regras));
  r.privada('PUT', '/api/encargos', { corpo: cadastros.encargos }, ({ corpo }) => configuracoes.salvarEncargos(corpo));
  r.privada('POST', '/api/cadastros/formas', { corpo: cadastros.nome }, ({ corpo }) => configuracoes.criarCadastro('formas', corpo));
  r.privada('POST', '/api/cadastros/categorias', { corpo: cadastros.categoria }, ({ corpo }) => configuracoes.criarCadastro('categorias', corpo));
  r.privada('PUT', '/api/cadastros/:grupo/:id', { corpo: cadastros.ativo }, ({ params, corpo }) => configuracoes.alterarAtivo(params.grupo, params.id, corpo.ativo));
}
