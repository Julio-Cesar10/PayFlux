// Estatísticas do painel: tabela diária do mês e tabela mensal (3, 6, 9 ou 12 meses), com poucas consultas agrupadas.
import { consultar, buscar, executar } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { hoje, mesAtual, somaMeses, limitesDoMes, diasNoMes, dataMaisDias, agora } from '../dominio/datas.js';
import { exigir } from '../erros.js';
import { situacaoDaConta } from './contasPagar.js';

const doisDigitos = (n) => String(n).padStart(2, '0');
const porMes = (linhas, mes) => linhas.filter((l) => l.mes === mes);

/** Vendas por dia no intervalo [inicio, fim): lançamentos de venda + vendas a prazo, respeitando a edição do gestor. */
function vendasPorDia(inicio, fim) {
  const dias = new Map();
  const somar = (dia, quantidade, valor) => { const x = dias.get(dia) ?? { calculado: 0, valor: 0, editado: null }; x.calculado += quantidade; x.valor += valor; dias.set(dia, x); };
  for (const r of consultar("SELECT dia, COUNT(*) n, SUM(valor) v FROM lancamentos WHERE tipo='entrada' AND natureza='venda' AND estornado=0 AND dia>=? AND dia<? GROUP BY dia", inicio, fim)) somar(r.dia, r.n, r.v);
  for (const r of consultar('SELECT data_venda dia, COUNT(*) n, SUM(valor) v FROM contas_receber WHERE data_venda>=? AND data_venda<? GROUP BY data_venda', inicio, fim)) somar(r.dia, r.n, r.v);
  for (const r of consultar('SELECT dia, quantidade FROM vendas_diarias WHERE dia>=? AND dia<?', inicio, fim)) {
    const x = dias.get(r.dia) ?? { calculado: 0, valor: 0, editado: null };
    x.editado = r.quantidade; dias.set(r.dia, x);
  }
  return dias;
}

export function tabelaDiaria(mes) {
  const [inicio, fim] = limitesDoMes(mes);
  const dias = vendasPorDia(inicio, fim);
  return Array.from({ length: diasNoMes(mes) }, (_, i) => {
    const dia = `${mes}-${doisDigitos(i + 1)}`;
    const x = dias.get(dia) ?? { calculado: 0, valor: 0, editado: null };
    return { dia, quantidade: x.editado ?? x.calculado, calculado: x.calculado, valor: x.valor, editado: x.editado !== null };
  });
}

function somarContas(linhas) {
  const resumo = {};
  for (const c of linhas) {
    const situacao = situacaoDaConta(c.valor, c.pago, c.vencimento);
    resumo[situacao] = (resumo[situacao] ?? 0) + (situacao === 'quitada' ? c.valor : c.valor - c.pago);
  }
  return resumo;
}

function estatisticasMensais(meses) {
  const [inicio] = limitesDoMes(meses[0]);
  const [, fim] = limitesDoMes(meses[meses.length - 1]);
  const vendas = vendasPorDia(inicio, fim);
  const porForma = consultar("SELECT substr(l.dia,1,7) mes, f.nome, SUM(l.valor) total FROM lancamentos l JOIN formas_pagamento f ON f.id=l.forma_id WHERE l.tipo='entrada' AND l.natureza='venda' AND l.estornado=0 AND l.dia>=? AND l.dia<? GROUP BY mes, f.id", inicio, fim);
  const movimento = consultar("SELECT substr(dia,1,7) mes, tipo, SUM(valor) total FROM lancamentos WHERE tipo IN('entrada','saida') AND estornado=0 AND dia>=? AND dia<? GROUP BY mes, tipo", inicio, fim);
  const pagar = consultar('SELECT substr(c.vencimento,1,7) mes, c.valor, c.vencimento, (SELECT COALESCE(SUM(valor_pago),0) FROM pagamentos WHERE conta_id=c.id) pago FROM contas_pagar c WHERE c.vencimento>=? AND c.vencimento<?', inicio, fim);
  const receber = consultar('SELECT substr(c.vencimento,1,7) mes, c.valor, c.vencimento, (SELECT COALESCE(SUM(valor_recebido),0) FROM recebimentos WHERE conta_id=c.id) pago FROM contas_receber c WHERE c.vencimento>=? AND c.vencimento<?', inicio, fim);
  const folhas = consultar('SELECT fo.competencia mes, COUNT(*) n, SUM(i.bruto) bruto, SUM(i.liquido) liquido FROM folha_itens i JOIN folhas fo ON fo.id=i.folha_id WHERE i.bruto>0 AND fo.competencia BETWEEN ? AND ? GROUP BY fo.competencia', meses[0], meses[meses.length - 1]);
  const diferencas = consultar('SELECT substr(fechado_em,1,7) mes, SUM(diferenca) total FROM caixas WHERE fechado_em>=? AND fechado_em<? GROUP BY mes', inicio, fim);
  const fechados = new Set(consultar('SELECT mes FROM meses_fechados WHERE mes BETWEEN ? AND ?', meses[0], meses[meses.length - 1]).map((r) => r.mes));

  return meses.map((mes) => {
    let quantidade = 0, valor = 0;
    for (const [dia, x] of vendas) if (dia.startsWith(mes)) { quantidade += x.editado ?? x.calculado; valor += x.valor; }
    const total = (tipo) => movimento.find((m) => m.mes === mes && m.tipo === tipo)?.total ?? 0;
    const folha = folhas.find((f) => f.mes === mes);
    return {
      mes, fechado: fechados.has(mes), vendas: quantidade, valor, ticket: quantidade ? Math.round(valor / quantidade) : 0,
      porForma: Object.fromEntries(porMes(porForma, mes).map((r) => [r.nome, r.total])),
      entradas: total('entrada'), saidas: total('saida'), saldo: total('entrada') - total('saida'),
      pagar: somarContas(porMes(pagar, mes)), receber: somarContas(porMes(receber, mes)),
      folha: { funcionarios: folha?.n ?? 0, bruto: folha?.bruto ?? 0, descontos: (folha?.bruto ?? 0) - (folha?.liquido ?? 0), liquido: folha?.liquido ?? 0 },
      diferencaCaixa: diferencas.find((d) => d.mes === mes)?.total ?? 0,
    };
  });
}

const emAberto = (tabela, tabelaBaixas, colunaBaixa, condicao, ...parametros) => buscar(
  `SELECT COALESCE(SUM(c.valor - (SELECT COALESCE(SUM(${colunaBaixa}),0) FROM ${tabelaBaixas} WHERE conta_id=c.id)),0) s FROM ${tabela} c WHERE ${condicao}`, ...parametros).s;

function resumoDosCartoes() {
  const hojeIso = hoje(), em7 = dataMaisDias(7);
  const pagar = (cond, ...p) => emAberto('contas_pagar', 'pagamentos', 'valor_pago', cond, ...p);
  const receber = (cond, ...p) => emAberto('contas_receber', 'recebimentos', 'valor_recebido', cond, ...p);
  return {
    pagarAtraso: pagar('c.vencimento<?', hojeIso), pagarEm7: pagar('c.vencimento>=? AND c.vencimento<=?', hojeIso, em7),
    receberAtraso: receber('c.vencimento<?', hojeIso), receberEm7: receber('c.vencimento>=? AND c.vencimento<=?', hojeIso, em7),
  };
}

export function obter({ meses, mes }) {
  const atual = mesAtual();
  const lista = Array.from({ length: meses + 1 }, (_, i) => somaMeses(atual, i - meses)); // mais antigo -> atual
  const calculados = estatisticasMensais(lista);
  calculados.forEach((m, i) => { m.variacao = i > 0 && calculados[i - 1].vendas ? Math.round(((m.vendas - calculados[i - 1].vendas) / calculados[i - 1].vendas) * 1000) / 10 : null; });
  const [inicioPeriodo] = limitesDoMes(lista[1]);
  const [, fimPeriodo] = limitesDoMes(atual);
  const mesDoDiario = mes ?? atual;
  return {
    atual,
    mensal: calculados.slice(1).reverse(),
    categorias: consultar("SELECT c.nome, SUM(l.valor) total FROM lancamentos l JOIN categorias c ON c.id=l.categoria_id WHERE l.tipo='saida' AND l.estornado=0 AND l.dia>=? AND l.dia<? GROUP BY c.id ORDER BY total DESC LIMIT 5", inicioPeriodo, fimPeriodo),
    resumo: resumoDosCartoes(),
    diario: { mes: mesDoDiario, fechado: mesFechado(mesDoDiario), linhas: tabelaDiaria(mesDoDiario) },
  };
}

const mesFechado = (mes) => !!buscar('SELECT 1 x FROM meses_fechados WHERE mes=?', mes);
const exigirMesAberto = (mes) => exigir(!mesFechado(mes), 'Mês fechado: reabra o mês para alterar.', 409);

export function editarVendasDoDia(dia, quantidade) {
  exigirMesAberto(dia.slice(0, 7));
  const antes = tabelaDiaria(dia.slice(0, 7)).find((l) => l.dia === dia)?.quantidade;
  executar('INSERT INTO vendas_diarias(dia,quantidade,editado_em) VALUES(?,?,?) ON CONFLICT(dia) DO UPDATE SET quantidade=excluded.quantidade, editado_em=excluded.editado_em', dia, quantidade, agora());
  registrar('editar', 'vendas_diarias', null, { dia, antes, depois: quantidade });
}
export function desfazerEdicaoDoDia(dia) {
  exigirMesAberto(dia.slice(0, 7));
  executar('DELETE FROM vendas_diarias WHERE dia=?', dia);
  registrar('editar', 'vendas_diarias', null, { dia, voltou_ao_calculado: true });
}
export function fecharMes(mes) {
  exigir(mes <= mesAtual(), 'Não é possível fechar um mês futuro.');
  executar('INSERT OR REPLACE INTO meses_fechados(mes,fechado_em) VALUES(?,?)', mes, agora());
  registrar('fechar', 'mes', null, { mes });
}
export function reabrirMes(mes) {
  executar('DELETE FROM meses_fechados WHERE mes=?', mes);
  registrar('reabrir', 'mes', null, { mes });
}
