// Relatórios tabulares (a interface exporta CSV e imprime/PDF pelo navegador).
import { consultar } from '../banco/conexao.js';
import { hoje, mesAtual } from '../dominio/datas.js';
import { situacaoDaConta } from './contasPagar.js';

const comSituacao = (linhas) => linhas.map(({ valor, pago, vencimento, ...resto }) => ({ ...resto, valor, pago, situacao: situacaoDaConta(valor, pago, vencimento) }));

const RELATORIOS = {
  fluxo: {
    titulo: 'Fluxo de caixa', colunas: ['Data', 'Tipo', 'Forma', 'Categoria', 'Descrição', 'Valor'], dinheiro: [5],
    gerar: (de, ate) => consultar(`SELECT l.dia, l.tipo, f.nome forma, c.nome categoria, COALESCE(l.descricao,l.motivo,'') descricao,
      CASE WHEN l.tipo IN('saida','sangria') THEN -l.valor ELSE l.valor END valor FROM lancamentos l
      LEFT JOIN formas_pagamento f ON f.id=l.forma_id LEFT JOIN categorias c ON c.id=l.categoria_id
      WHERE l.estornado=0 AND l.tipo!='estorno' AND l.dia BETWEEN ? AND ? ORDER BY l.id`, de, ate),
  },
  fechamentos: {
    titulo: 'Fechamentos de caixa', colunas: ['Aberto em', 'Fechado em', 'Fundo de troco', 'Esperado em dinheiro', 'Contado', 'Diferença', 'Justificativa'], dinheiro: [2, 3, 4, 5],
    gerar: (de, ate) => consultar(`SELECT aberto_em, fechado_em, valor_inicial, esperado_dinheiro, valor_contado, diferenca, COALESCE(justificativa,'') justificativa
      FROM caixas WHERE fechado_em IS NOT NULL AND substr(fechado_em,1,10) BETWEEN ? AND ? ORDER BY id`, de, ate),
  },
  pagar: {
    titulo: 'Contas a pagar', colunas: ['Vencimento', 'Credor', 'Descrição', 'Categoria', 'Valor', 'Pago', 'Situação'], dinheiro: [4, 5],
    gerar: (de, ate) => comSituacao(consultar(`SELECT c.vencimento, COALESCE(c.credor,'') credor, c.descricao, COALESCE(cat.nome,'') categoria, c.valor,
      (SELECT COALESCE(SUM(valor_pago),0) FROM pagamentos WHERE conta_id=c.id) pago FROM contas_pagar c
      LEFT JOIN categorias cat ON cat.id=c.categoria_id WHERE c.vencimento BETWEEN ? AND ? ORDER BY c.vencimento`, de, ate)),
  },
  receber: {
    titulo: 'Vendas a prazo (a receber)', colunas: ['Vencimento', 'Cliente', 'Descrição', 'Valor', 'Recebido', 'Situação'], dinheiro: [3, 4],
    gerar: (de, ate) => comSituacao(consultar(`SELECT c.vencimento, c.cliente, c.descricao, c.valor,
      (SELECT COALESCE(SUM(valor_recebido),0) FROM recebimentos WHERE conta_id=c.id) pago FROM contas_receber c
      WHERE c.vencimento BETWEEN ? AND ? ORDER BY c.vencimento`, de, ate)),
  },
  folha: {
    titulo: 'Folha por competência', colunas: ['Competência', 'Funcionário', 'Vínculo', 'Bruto', 'Descontos', 'Líquido', 'Pago em'], dinheiro: [3, 4, 5],
    gerar: (de, ate) => consultar(`SELECT fo.competencia, f.nome, f.vinculo, i.bruto, i.bruto-i.liquido descontos, i.liquido, COALESCE(i.pago_em,'') pago
      FROM folha_itens i JOIN folhas fo ON fo.id=i.folha_id JOIN funcionarios f ON f.id=i.funcionario_id
      WHERE i.bruto>0 AND fo.competencia BETWEEN ? AND ? ORDER BY fo.competencia, f.nome`, de.slice(0, 7), ate.slice(0, 7)),
  },
  categorias: {
    titulo: 'Totais por categoria', colunas: ['Categoria', 'Tipo', 'Total'], dinheiro: [2],
    gerar: (de, ate) => consultar(`SELECT COALESCE(c.nome,'Sem categoria') nome, CASE l.tipo WHEN 'entrada' THEN 'Entrada' ELSE 'Saída' END tipo, SUM(l.valor) total
      FROM lancamentos l LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.tipo IN('entrada','saida') AND l.estornado=0 AND l.dia BETWEEN ? AND ?
      GROUP BY c.id, l.tipo ORDER BY l.tipo, total DESC`, de, ate),
  },
};

export const tiposDeRelatorio = Object.keys(RELATORIOS);

export function gerar(tipo, { de, ate }) {
  const relatorio = RELATORIOS[tipo];
  const inicio = de ?? `${mesAtual()}-01`, fim = ate ?? hoje();
  return { titulo: relatorio.titulo, colunas: relatorio.colunas, dinheiro: relatorio.dinheiro, de: inicio, ate: fim,
    linhas: relatorio.gerar(inicio, fim).map((linha) => Object.values(linha)) };
}
