// Contas a pagar e seus pagamentos.
import { consultar, buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { agora, hoje } from '../dominio/datas.js';
import { exigir } from '../erros.js';
import { caixaAberto, registrarLancamento } from './caixa.js';
import { exigirFormaAtiva, exigirCategoriaAtiva } from './referencias.js';

export const situacaoDaConta = (valor, pago, vencimento) => (pago >= valor ? 'quitada' : vencimento < hoje() ? 'atraso' : 'pendente');
const PAGO = '(SELECT COALESCE(SUM(valor_pago),0) FROM pagamentos WHERE conta_id=c.id)';

export function listar() {
  return consultar(`SELECT c.*, cat.nome categoria, ${PAGO} pago FROM contas_pagar c LEFT JOIN categorias cat ON cat.id=c.categoria_id ORDER BY c.vencimento`)
    .map((c) => ({ ...c, situacao: situacaoDaConta(c.valor, c.pago, c.vencimento) }));
}

export function criar(dados) {
  exigirCategoriaAtiva(dados.categoria_id);
  const { id } = executar('INSERT INTO contas_pagar(credor,descricao,categoria_id,valor,vencimento,recorrente,criado_em) VALUES(?,?,?,?,?,?,?)',
    dados.credor, dados.descricao, dados.categoria_id, dados.valor, dados.vencimento, dados.recorrente ? 1 : 0, agora());
  registrar('criar', 'conta_pagar', id, dados);
  return { id };
}

export function excluir(id) {
  exigir(buscar('SELECT 1 x FROM contas_pagar WHERE id=?', id), 'Conta não encontrada.', 404);
  exigir(!buscar('SELECT 1 x FROM pagamentos WHERE conta_id=?', id), 'Conta com pagamentos só pode ser mantida no histórico.', 409);
  executar('DELETE FROM contas_pagar WHERE id=?', id);
  registrar('excluir', 'conta_pagar', id);
}

function criarProximaRecorrencia(conta) {
  const proximo = new Date(`${conta.vencimento}T12:00:00`);
  proximo.setMonth(proximo.getMonth() + 1);
  executar('INSERT INTO contas_pagar(credor,descricao,categoria_id,valor,vencimento,recorrente,criado_em) VALUES(?,?,?,?,?,1,?)',
    conta.credor, conta.descricao, conta.categoria_id, conta.valor, proximo.toISOString().slice(0, 10), agora());
}

export function pagar(id, { valor, data, forma_id, pelo_caixa }) {
  const conta = buscar(`SELECT c.*, ${PAGO} pago FROM contas_pagar c WHERE c.id=?`, id);
  exigir(conta, 'Conta não encontrada.', 404);
  const saldo = conta.valor - conta.pago;
  exigir(saldo > 0, 'Conta já quitada.', 409);
  exigir(valor <= saldo, 'Valor pago: não pode ser maior que o saldo em aberto.');
  exigirFormaAtiva(forma_id);
  transacao(() => {
    let lancamentoId = null;
    if (pelo_caixa) {
      const caixa = caixaAberto();
      exigir(caixa, 'Abra o caixa para pagar por ele.', 409);
      lancamentoId = registrarLancamento(caixa, { tipo: 'saida', valor, forma_id, categoria_id: conta.categoria_id, descricao: `Pagamento: ${conta.descricao}` });
    }
    executar('INSERT INTO pagamentos(conta_id,valor_pago,data_pagamento,forma_id,lancamento_id) VALUES(?,?,?,?,?)', id, valor, data ?? hoje(), forma_id, lancamentoId);
    registrar('pagar', 'conta_pagar', id, { valor });
    if (conta.recorrente && valor === saldo) criarProximaRecorrencia(conta);
  });
}
