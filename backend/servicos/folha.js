// Folha de pagamento: competências, eventos, cálculo, fechamento e pagamento.
import { consultar, buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { agora, hoje } from '../dominio/datas.js';
import { calcularItem } from '../dominio/folha.js';
import { exigir } from '../erros.js';
import { nomeDaLoja, tabelasDeEncargos } from './configuracoes.js';
import { exigirFormaAtiva, exigirFuncionarioAtivo } from './referencias.js';

export const listar = () => consultar('SELECT * FROM folhas ORDER BY competencia DESC');

function garantirItens(folha) {
  if (folha.situacao !== 'aberta') return;
  executar(`INSERT OR IGNORE INTO folha_itens(folha_id,funcionario_id) SELECT ?, id FROM funcionarios WHERE ativo=1`, folha.id);
}

function obterFolha(id) {
  const folha = buscar('SELECT * FROM folhas WHERE id=?', id);
  exigir(folha, 'Folha não encontrada.', 404);
  return folha;
}
function obterFolhaAberta(id) {
  const folha = obterFolha(id);
  exigir(folha.situacao === 'aberta', 'Folha fechada: o gestor precisa reabri-la.', 409);
  return folha;
}

export function abrir({ competencia }) {
  let folha = buscar('SELECT * FROM folhas WHERE competencia=?', competencia);
  if (!folha) {
    const { id } = executar('INSERT INTO folhas(competencia) VALUES(?)', competencia);
    registrar('criar', 'folha', id, { competencia });
    folha = { id };
  }
  return { id: folha.id };
}

export function detalhar(id) {
  const folha = obterFolha(id);
  garantirItens(folha);
  return {
    folha,
    itens: consultar(`SELECT i.*, f.nome, f.cargo, f.vinculo, f.salario_base, f.valor_diaria FROM folha_itens i
      JOIN funcionarios f ON f.id=i.funcionario_id WHERE i.folha_id=? ORDER BY f.nome`, id),
    eventos: consultar('SELECT * FROM eventos_folha WHERE folha_id=? ORDER BY id', id),
    loja: nomeDaLoja(),
  };
}

export function definirDias(id, { funcionario_id, dias }) {
  obterFolhaAberta(id);
  executar('UPDATE folha_itens SET dias_trabalhados=? WHERE folha_id=? AND funcionario_id=?', dias, id, funcionario_id);
}

export function lancarEvento(id, dados) {
  obterFolhaAberta(id);
  exigirFuncionarioAtivo(dados.funcionario_id);
  const comissao = dados.tipo === 'provento' && dados.comissao;
  const { id: eventoId } = executar('INSERT INTO eventos_folha(folha_id,funcionario_id,tipo,descricao,valor,comissao,aprovado) VALUES(?,?,?,?,?,?,?)',
    id, dados.funcionario_id, dados.tipo, dados.descricao, dados.valor, comissao ? 1 : 0, comissao ? 0 : 1);
  registrar('criar', 'evento_folha', eventoId, dados);
  return { id: eventoId };
}

function obterEvento(id) {
  const evento = buscar('SELECT * FROM eventos_folha WHERE id=?', id);
  exigir(evento, 'Evento não encontrado.', 404);
  obterFolhaAberta(evento.folha_id);
  return evento;
}
export function aprovarComissao(id, { aprovado }) {
  const evento = obterEvento(id);
  exigir(evento.comissao, 'Somente comissões precisam de aprovação.');
  executar('UPDATE eventos_folha SET aprovado=? WHERE id=?', aprovado ? 1 : 0, id);
  registrar(aprovado ? 'aprovar' : 'revogar', 'comissao', id, { valor: evento.valor });
}
export function removerEvento(id) {
  obterEvento(id);
  executar('DELETE FROM eventos_folha WHERE id=?', id);
  registrar('excluir', 'evento_folha', id);
}

export function calcular(id) {
  const folha = obterFolhaAberta(id);
  garantirItens(folha);
  const encargos = tabelasDeEncargos();
  const funcionarios = new Map(consultar('SELECT * FROM funcionarios').map((f) => [f.id, f]));
  const eventos = consultar('SELECT * FROM eventos_folha WHERE folha_id=?', id);
  transacao(() => {
    for (const item of consultar('SELECT * FROM folha_itens WHERE folha_id=?', id)) {
      const c = calcularItem(funcionarios.get(item.funcionario_id), item, eventos.filter((e) => e.funcionario_id === item.funcionario_id), encargos);
      executar('UPDATE folha_itens SET base=?,proventos=?,descontos=?,inss=?,irrf=?,fgts=?,prov_13=?,prov_ferias=?,bruto=?,liquido=? WHERE id=?',
        c.base, c.proventos, c.descontos, c.inss, c.irrf, c.fgts, c.prov_13, c.prov_ferias, c.bruto, c.liquido, item.id);
    }
    registrar('calcular', 'folha', id, { competencia: folha.competencia });
  });
}

export function fechar(id) {
  const folha = obterFolhaAberta(id);
  exigir(!buscar('SELECT 1 x FROM folha_itens WHERE folha_id=? AND bruto=0', id), 'Calcule a folha antes de fechar (há funcionários sem cálculo).', 409);
  executar("UPDATE folhas SET situacao='fechada', fechada_em=? WHERE id=?", agora(), id);
  registrar('fechar', 'folha', id, { competencia: folha.competencia });
}
export function reabrir(id) {
  obterFolha(id);
  executar("UPDATE folhas SET situacao='aberta', fechada_em=NULL WHERE id=?", id);
  registrar('reabrir', 'folha', id);
}

export function registrarPagamento(id, itemId, { forma_id, data }) {
  exigir(obterFolha(id).situacao === 'fechada', 'Feche a folha antes de registrar o pagamento.', 409);
  exigirFormaAtiva(forma_id);
  const { alteracoes } = executar('UPDATE folha_itens SET pago_em=?, pago_forma_id=? WHERE id=? AND folha_id=?', data ?? hoje(), forma_id, itemId, id);
  exigir(alteracoes, 'Item da folha não encontrado.', 404);
  registrar('pagar', 'folha_item', itemId, { forma_id });
}
