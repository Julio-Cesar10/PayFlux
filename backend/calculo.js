// Regras de cálculo: folha de pagamento (valores em centavos) e estatísticas do painel.
import { all, get, hoje } from './db.js';

/* ---------- Folha ---------- */
export function tabelasEncargos() {
  const linhas = all('SELECT * FROM tabelas_encargos ORDER BY nome, faixa_ate');
  return {
    inss: linhas.filter((l) => l.nome === 'INSS'),
    irrf: linhas.filter((l) => l.nome === 'IRRF'),
    deducaoDependente: Number(get("SELECT valor FROM config WHERE chave='irrf_deducao_dependente'")?.valor ?? 0),
    fgtsPct: Number(get("SELECT valor FROM config WHERE chave='fgts_pct'")?.valor ?? 8),
  };
}

export function calcInss(bruto, faixas) {
  let anterior = 0, total = 0;
  for (const f of faixas) {
    const parte = Math.min(bruto, f.faixa_ate) - anterior;
    if (parte > 0) total += (parte * f.aliquota) / 100;
    anterior = f.faixa_ate;
    if (bruto <= f.faixa_ate) break;
  }
  return Math.round(total);
}

export function calcIrrf(base, faixas) {
  if (base <= 0) return 0;
  const f = faixas.find((x) => base <= x.faixa_ate) ?? faixas[faixas.length - 1];
  return f ? Math.max(0, Math.round((base * f.aliquota) / 100 - f.deducao)) : 0;
}

// Calcula um item da folha. CLT: encargos e provisões; diarista: diária x dias, sem encargos de CLT (RN21).
export function calcularItem(func, item, eventos, enc) {
  const proventos = eventos.filter((e) => e.tipo === 'provento' && (!e.comissao || e.aprovado)).reduce((s, e) => s + e.valor, 0);
  const descontos = eventos.filter((e) => e.tipo === 'desconto').reduce((s, e) => s + e.valor, 0);
  if (func.vinculo === 'diarista') {
    const base = func.valor_diaria * (item.dias_trabalhados || 0);
    const bruto = base + proventos;
    return { base, proventos, descontos, inss: 0, irrf: 0, fgts: 0, prov_13: 0, prov_ferias: 0, bruto, liquido: bruto - descontos };
  }
  const base = func.salario_base;
  const bruto = base + proventos;
  const inss = calcInss(bruto, enc.inss);
  const irrf = calcIrrf(bruto - inss - func.dependentes * enc.deducaoDependente, enc.irrf);
  return {
    base, proventos, descontos, inss, irrf,
    fgts: Math.round((bruto * enc.fgtsPct) / 100),
    prov_13: Math.round(bruto / 12),
    prov_ferias: Math.round(((bruto / 12) * 4) / 3), // 1/12 do salário + 1/3 constitucional
    bruto, liquido: bruto - inss - irrf - descontos,
  };
}

/* ---------- Estatísticas ---------- */
const pad = (n) => String(n).padStart(2, '0');
export const mesAtual = () => hoje().slice(0, 7);
export function somaMeses(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
const limites = (mes) => [`${mes}-01`, `${somaMeses(mes, 1)}-01`];
const diasNoMes = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };

function vendasDoMes(mes) {
  const [ini, fim] = limites(mes);
  const porDia = new Map();
  const some = (dia, n, v) => { const x = porDia.get(dia) ?? { calculado: 0, valor: 0 }; x.calculado += n; x.valor += v; porDia.set(dia, x); };
  for (const r of all("SELECT dia, COUNT(*) n, SUM(valor) v FROM lancamentos WHERE tipo='entrada' AND natureza='venda' AND estornado=0 AND dia>=? AND dia<? GROUP BY dia", ini, fim)) some(r.dia, r.n, r.v);
  for (const r of all('SELECT data_venda dia, COUNT(*) n, SUM(valor) v FROM contas_receber WHERE data_venda>=? AND data_venda<? GROUP BY data_venda', ini, fim)) some(r.dia, r.n, r.v);
  const ed = new Map(all('SELECT dia, quantidade FROM vendas_diarias WHERE dia>=? AND dia<?', ini, fim).map((r) => [r.dia, r.quantidade]));
  return { porDia, ed };
}

export function tabelaDiaria(mes) {
  const { porDia, ed } = vendasDoMes(mes);
  const linhas = [];
  for (let d = 1; d <= diasNoMes(mes); d++) {
    const dia = `${mes}-${pad(d)}`;
    const x = porDia.get(dia) ?? { calculado: 0, valor: 0 };
    linhas.push({ dia, quantidade: ed.has(dia) ? ed.get(dia) : x.calculado, calculado: x.calculado, valor: x.valor, editado: ed.has(dia) });
  }
  return linhas;
}

function situacaoConta(valor, pago, venc) { return pago >= valor ? 'quitada' : venc < hoje() ? 'atraso' : 'pendente'; }

function estatMes(mes) {
  const [ini, fim] = limites(mes);
  const { porDia, ed } = vendasDoMes(mes);
  let vendas = 0, valor = 0;
  for (const [dia, x] of porDia) { valor += x.valor; if (!ed.has(dia)) vendas += x.calculado; }
  for (const q of ed.values()) vendas += q;
  const porForma = all("SELECT f.nome, SUM(l.valor) total FROM lancamentos l JOIN formas_pagamento f ON f.id=l.forma_id WHERE l.tipo='entrada' AND l.natureza='venda' AND l.estornado=0 AND l.dia>=? AND l.dia<? GROUP BY f.id", ini, fim);
  const soma = (t) => get("SELECT COALESCE(SUM(valor),0) s FROM lancamentos WHERE tipo=? AND estornado=0 AND dia>=? AND dia<?", t, ini, fim).s;
  const entradas = soma('entrada'), saidas = soma('saida');
  const agrup = (linhas) => linhas.reduce((a, c) => {
    const s = situacaoConta(c.valor, c.pago, c.vencimento);
    a[s] = (a[s] ?? 0) + (s === 'quitada' ? c.valor : c.valor - c.pago); // quitada: valor total; demais: saldo em aberto
    a[`${s}_qtd`] = (a[`${s}_qtd`] ?? 0) + 1;
    return a;
  }, {});
  const pagar = agrup(all('SELECT c.valor, c.vencimento, COALESCE((SELECT SUM(valor_pago) FROM pagamentos WHERE conta_id=c.id),0) pago FROM contas_pagar c WHERE c.vencimento>=? AND c.vencimento<?', ini, fim));
  const receber = agrup(all('SELECT c.valor, c.vencimento, COALESCE((SELECT SUM(valor_recebido) FROM recebimentos WHERE conta_id=c.id),0) pago FROM contas_receber c WHERE c.vencimento>=? AND c.vencimento<?', ini, fim));
  const f = get("SELECT COUNT(*) n, COALESCE(SUM(i.bruto),0) bruto, COALESCE(SUM(i.liquido),0) liquido FROM folha_itens i JOIN folhas fo ON fo.id=i.folha_id WHERE fo.competencia=? AND i.bruto>0", mes);
  const dif = get('SELECT COALESCE(SUM(diferenca),0) s FROM caixas WHERE fechado_em>=? AND fechado_em<?', ini, fim).s;
  return {
    mes, fechado: !!get('SELECT 1 x FROM meses_fechados WHERE mes=?', mes),
    vendas, valor, ticket: vendas ? Math.round(valor / vendas) : 0,
    porForma: Object.fromEntries(porForma.map((r) => [r.nome, r.total])),
    entradas, saidas, saldo: entradas - saidas, pagar, receber,
    folha: { funcionarios: f.n, bruto: f.bruto, descontos: f.bruto - f.liquido, liquido: f.liquido }, diferencaCaixa: dif,
  };
}

export function estatisticas(meses, mesDiario) {
  const atual = mesAtual();
  const lista = [];
  for (let i = meses; i >= 0; i--) lista.push(estatMes(somaMeses(atual, -i)));
  lista.forEach((m, i) => { m.variacao = i > 0 && lista[i - 1].vendas ? Math.round(((m.vendas - lista[i - 1].vendas) / lista[i - 1].vendas) * 1000) / 10 : null; });
  const mensal = lista.slice(1).reverse();
  const [ini] = limites(mensal[mensal.length - 1].mes), [, fim] = limites(atual);
  const categorias = all("SELECT c.nome, SUM(l.valor) total FROM lancamentos l JOIN categorias c ON c.id=l.categoria_id WHERE l.tipo='saida' AND l.estornado=0 AND l.dia>=? AND l.dia<? GROUP BY c.id ORDER BY total DESC LIMIT 5", ini, fim);
  const t = hoje(), em7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const aberto = (tab, col, cond, ...p) => get(`SELECT COALESCE(SUM(c.valor - COALESCE((SELECT SUM(${col}) FROM ${tab === 'contas_pagar' ? 'pagamentos' : 'recebimentos'} WHERE conta_id=c.id),0)),0) s FROM ${tab} c WHERE ${cond}`, ...p).s;
  const resumo = {
    pagarAtraso: aberto('contas_pagar', 'valor_pago', 'c.vencimento<?', t), pagarEm7: aberto('contas_pagar', 'valor_pago', 'c.vencimento>=? AND c.vencimento<=?', t, em7),
    receberAtraso: aberto('contas_receber', 'valor_recebido', 'c.vencimento<?', t), receberEm7: aberto('contas_receber', 'valor_recebido', 'c.vencimento>=? AND c.vencimento<=?', t, em7),
  };
  const mes = mesDiario || atual;
  return { atual, mensal, categorias, resumo, diario: { mes, fechado: !!get('SELECT 1 x FROM meses_fechados WHERE mes=?', mes), linhas: tabelaDiaria(mes) } };
}
