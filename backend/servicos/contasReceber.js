// Vendas a prazo (contas a receber) e seus recebimentos. Juros, multa e prazo vêm das regras do gestor.
import { consultar, buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { agora, hoje, diasEntre } from '../dominio/datas.js';
import { exigir } from '../erros.js';
import { caixaAberto, registrarLancamento } from './caixa.js';
import { situacaoDaConta } from './contasPagar.js';
import { regraNumerica } from './configuracoes.js';
import { exigirFormaAtiva } from './referencias.js';

const RECEBIDO = '(SELECT COALESCE(SUM(valor_recebido),0) FROM recebimentos WHERE conta_id=c.id)';

function saldoAtualizado(conta) {
  const saldo = conta.valor - conta.pago;
  if (saldo <= 0 || conta.vencimento >= hoje()) return Math.max(saldo, 0);
  const diasDeAtraso = diasEntre(conta.vencimento, hoje());
  const multa = (saldo * regraNumerica('multa_pct')) / 100;
  const juros = (saldo * regraNumerica('juros_mes_pct') * diasDeAtraso) / 3000; // % ao mês, proporcional aos dias
  return Math.round(saldo + multa + juros);
}

export function listar() {
  return consultar(`SELECT c.*, f.nome forma_prevista, ${RECEBIDO} pago FROM contas_receber c LEFT JOIN formas_pagamento f ON f.id=c.forma_prevista_id ORDER BY c.vencimento`)
    .map((c) => ({ ...c, situacao: situacaoDaConta(c.valor, c.pago, c.vencimento), saldo_atualizado: saldoAtualizado(c) }));
}

export function criar(dados) {
  const venda = dados.data_venda ?? hoje();
  const prazoMaximo = regraNumerica('prazo_maximo_dias');
  if (prazoMaximo > 0) exigir(diasEntre(venda, dados.vencimento) <= prazoMaximo, `Pela regra de vendas, o prazo máximo é de ${prazoMaximo} dias.`);
  if (dados.forma_prevista_id) exigirFormaAtiva(dados.forma_prevista_id);
  const { id } = executar('INSERT INTO contas_receber(cliente,descricao,valor,data_venda,vencimento,forma_prevista_id,criado_em) VALUES(?,?,?,?,?,?,?)',
    dados.cliente, dados.descricao, dados.valor, venda, dados.vencimento, dados.forma_prevista_id, agora());
  registrar('criar', 'conta_receber', id, dados);
  return { id };
}

export function excluir(id) {
  exigir(buscar('SELECT 1 x FROM contas_receber WHERE id=?', id), 'Venda não encontrada.', 404);
  exigir(!buscar('SELECT 1 x FROM recebimentos WHERE conta_id=?', id), 'Venda com recebimentos só pode ser mantida no histórico.', 409);
  executar('DELETE FROM contas_receber WHERE id=?', id);
  registrar('excluir', 'conta_receber', id);
}

export function receber(id, { valor, forma_id }) {
  const conta = buscar(`SELECT c.*, ${RECEBIDO} pago FROM contas_receber c WHERE c.id=?`, id);
  exigir(conta, 'Venda não encontrada.', 404);
  exigir(conta.valor - conta.pago > 0, 'Venda já quitada.', 409);
  exigirFormaAtiva(forma_id);
  const caixa = caixaAberto();
  exigir(caixa, 'Abra o caixa: o valor recebido entra no caixa do dia.', 409);
  transacao(() => {
    const lancamentoId = registrarLancamento(caixa, { tipo: 'entrada', natureza: 'outro', valor, forma_id, descricao: `Recebimento: ${conta.cliente} - ${conta.descricao}` });
    executar('INSERT INTO recebimentos(conta_id,valor_recebido,data_recebimento,forma_id,lancamento_id) VALUES(?,?,?,?,?)', id, valor, hoje(), forma_id, lancamentoId);
    registrar('receber', 'conta_receber', id, { valor });
  });
}
