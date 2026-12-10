// API do PayFlux. Valores monetários trafegam em centavos (inteiros).
import fs from 'node:fs';
import { all, get, run, tx, log, agora, hoje, ARQUIVO_DB } from './db.js';
import * as bd from './db.js';
import { tabelasEncargos, calcularItem, estatisticas, tabelaDiaria, mesAtual, somaMeses } from './calculo.js';

export class ErroHttp extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const exigir = (c, msg, status = 400) => { if (!c) throw new ErroHttp(msg, status); };
const inteiro = (v) => Number.isInteger(v);
const data = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const mesOk = (v) => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v);

export const rotas = [];
const R = (m, p, h) => rotas.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), h]);

const caixaAberto = () => get('SELECT * FROM caixas WHERE fechado_em IS NULL');
const idDinheiro = () => get("SELECT id FROM formas_pagamento WHERE lower(nome)='dinheiro'")?.id;
const regra = (k) => Number(get('SELECT valor FROM config WHERE chave=?', k)?.valor ?? 0);

/* ---------- Configurações ---------- */
R('GET', '/api/config', () => ({
  config: all('SELECT chave, valor, alterado_em FROM config ORDER BY chave'),
  formas: all('SELECT * FROM formas_pagamento ORDER BY nome'),
  categorias: all('SELECT * FROM categorias ORDER BY tipo, nome'),
  encargos: tabelasEncargos(),
}));
R('PUT', '/api/config', ({ body }) => {
  exigir(body && typeof body === 'object', 'Dados inválidos.');
  tx(() => {
    for (const [k, v] of Object.entries(body)) {
      exigir(/^[a-z0-9_]{1,40}$/.test(k), `Nome de regra inválido: ${k}`);
      const antes = get('SELECT valor FROM config WHERE chave=?', k)?.valor;
      if (antes === String(v)) continue;
      run('INSERT INTO config(chave,valor,alterado_em) VALUES(?,?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, alterado_em=excluded.alterado_em', k, String(v), agora());
      log('alterar', 'regra', null, { regra: k, antes, depois: String(v) });
    }
  });
  return { ok: true };
});
R('PUT', '/api/encargos', ({ body }) => {
  const { inss, irrf } = body ?? {};
  exigir(Array.isArray(inss) && Array.isArray(irrf), 'Tabelas inválidas.');
  tx(() => {
    run('DELETE FROM tabelas_encargos');
    for (const [nome, lista] of [['INSS', inss], ['IRRF', irrf]]) for (const f of lista) {
      exigir(inteiro(f.faixa_ate) && inteiro(f.deducao ?? 0) && Number.isFinite(Number(f.aliquota)), 'Faixa inválida.');
      run('INSERT INTO tabelas_encargos(nome,faixa_ate,aliquota,deducao) VALUES(?,?,?,?)', nome, f.faixa_ate, Number(f.aliquota), f.deducao ?? 0);
    }
    log('alterar', 'tabelas_encargos', null, 'Tabelas de INSS e IRRF atualizadas');
  });
  return { ok: true };
});
for (const [rota, tabela, extra] of [['formas', 'formas_pagamento', false], ['categorias', 'categorias', true]]) {
  R('POST', `/api/${rota}`, ({ body }) => {
    exigir(body?.nome?.trim(), 'Informe o nome.');
    if (extra) exigir(['receita', 'despesa'].includes(body.tipo), 'Informe o tipo.');
    try {
      const r = extra ? run('INSERT INTO categorias(nome,tipo) VALUES(?,?)', body.nome.trim(), body.tipo) : run('INSERT INTO formas_pagamento(nome) VALUES(?)', body.nome.trim());
      log('criar', tabela, Number(r.lastInsertRowid), body);
      return { id: Number(r.lastInsertRowid) };
    } catch { throw new ErroHttp('Esse nome já existe.', 409); }
  });
  R('PUT', `/api/${rota}/:id`, ({ params, body }) => {
    run(`UPDATE ${tabela} SET ativo=? WHERE id=?`, body.ativo ? 1 : 0, params.id);
    log('alterar', tabela, Number(params.id), { ativo: !!body.ativo });
    return { ok: true };
  });
}

/* ---------- Caixa ---------- */
function resumoCaixa(cx) {
  const lancs = all(`SELECT l.*, f.nome forma, c.nome categoria FROM lancamentos l LEFT JOIN formas_pagamento f ON f.id=l.forma_id LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.caixa_id=? ORDER BY l.id DESC`, cx.id);
  const validos = lancs.filter((l) => !l.estornado && l.tipo !== 'estorno');
  const din = idDinheiro();
  const porForma = {};
  let entradas = 0, saidas = 0, esperado = cx.valor_inicial;
  for (const l of validos) {
    if (l.tipo === 'entrada') { entradas += l.valor; porForma[l.forma] = (porForma[l.forma] ?? 0) + l.valor; if (l.forma_id === din) esperado += l.valor; }
    else if (l.tipo === 'saida') { saidas += l.valor; porForma[l.forma] = (porForma[l.forma] ?? 0) - l.valor; if (l.forma_id === din) esperado -= l.valor; }
    else if (l.tipo === 'sangria') esperado -= l.valor;
    else if (l.tipo === 'suprimento') esperado += l.valor;
  }
  return { caixa: cx, lancamentos: lancs, entradas, saidas, porForma, esperadoDinheiro: esperado };
}
R('GET', '/api/caixa/atual', () => { const cx = caixaAberto(); return cx ? resumoCaixa(cx) : { caixa: null }; });
R('GET', '/api/caixas', () => all('SELECT * FROM caixas ORDER BY id DESC LIMIT 60'));
R('GET', '/api/caixas/:id', ({ params }) => { const cx = get('SELECT * FROM caixas WHERE id=?', params.id); exigir(cx, 'Caixa não encontrado.', 404); return resumoCaixa(cx); });
R('POST', '/api/caixa/abrir', ({ body }) => {
  exigir(!caixaAberto(), 'Já existe um caixa aberto. Feche-o antes de abrir outro.', 409);
  exigir(inteiro(body?.valor_inicial) && body.valor_inicial >= 0, 'Informe o fundo de troco (pode ser zero).');
  const r = run('INSERT INTO caixas(aberto_em,valor_inicial) VALUES(?,?)', agora(), body.valor_inicial);
  log('abrir', 'caixa', Number(r.lastInsertRowid), { valor_inicial: body.valor_inicial });
  return { id: Number(r.lastInsertRowid) };
});
function criarLancamento(cx, { tipo, natureza, valor, forma_id, categoria_id, descricao, motivo }) {
  exigir(['entrada', 'saida', 'sangria', 'suprimento'].includes(tipo), 'Tipo de lançamento inválido.');
  exigir(inteiro(valor) && valor > 0, 'Informe um valor maior que zero.');
  if (tipo === 'sangria' || tipo === 'suprimento') exigir(motivo?.trim(), 'Informe o motivo.');
  else exigir(forma_id, 'Escolha a forma de pagamento.');
  const r = run('INSERT INTO lancamentos(caixa_id,tipo,natureza,valor,forma_id,categoria_id,descricao,motivo,criado_em,dia) VALUES(?,?,?,?,?,?,?,?,?,?)',
    cx.id, tipo, tipo === 'entrada' ? (natureza === 'venda' ? 'venda' : 'outro') : null, valor, forma_id ?? null, categoria_id ?? null, descricao ?? null, motivo ?? null, agora(), hoje());
  log('lançar', 'lancamento', Number(r.lastInsertRowid), { tipo, valor, natureza });
  return Number(r.lastInsertRowid);
}
R('POST', '/api/caixa/lancamentos', ({ body }) => {
  const cx = caixaAberto();
  exigir(cx, 'Abra o caixa antes de lançar valores.', 409);
  return { id: criarLancamento(cx, body) };
});
R('POST', '/api/caixa/lancamentos/:id/estornar', ({ params, body }) => {
  const cx = caixaAberto();
  exigir(cx, 'Só é possível estornar com o caixa aberto.', 409);
  exigir(body?.motivo?.trim(), 'Informe o motivo do estorno.');
  const l = get('SELECT * FROM lancamentos WHERE id=?', params.id);
  exigir(l && l.caixa_id === cx.id, 'Lançamento não pertence ao caixa aberto.', 409);
  exigir(!l.estornado && l.tipo !== 'estorno', 'Lançamento já estornado.', 409);
  tx(() => {
    run('UPDATE lancamentos SET estornado=1 WHERE id=?', l.id);
    run("INSERT INTO lancamentos(caixa_id,tipo,valor,forma_id,descricao,motivo,estornado_de,criado_em,dia) VALUES(?,'estorno',?,?,?,?,?,?,?)", cx.id, l.valor, l.forma_id, `Estorno do lançamento #${l.id}`, body.motivo.trim(), l.id, agora(), hoje());
    log('estornar', 'lancamento', l.id, { motivo: body.motivo.trim(), valor: l.valor });
  });
  return { ok: true };
});
R('POST', '/api/caixa/fechar', ({ body }) => {
  const cx = caixaAberto();
  exigir(cx, 'Não há caixa aberto.', 409);
  exigir(inteiro(body?.valor_contado) && body.valor_contado >= 0, 'Informe o valor contado em dinheiro.');
  const { esperadoDinheiro } = resumoCaixa(cx);
  const diferenca = body.valor_contado - esperadoDinheiro;
  if (diferenca !== 0) exigir(body.justificativa?.trim(), 'Há diferença no fechamento: informe a justificativa.');
  run('UPDATE caixas SET fechado_em=?, valor_contado=?, esperado_dinheiro=?, diferenca=?, justificativa=? WHERE id=?', agora(), body.valor_contado, esperadoDinheiro, diferenca, body.justificativa?.trim() ?? null, cx.id);
  log('fechar', 'caixa', cx.id, { esperado: esperadoDinheiro, contado: body.valor_contado, diferenca });
  return { diferenca, esperado: esperadoDinheiro };
});

/* ---------- Contas a pagar ---------- */
const situacao = (valor, pago, venc) => (pago >= valor ? 'quitada' : venc < hoje() ? 'atraso' : 'pendente');
R('GET', '/api/contas-pagar', () => all(`SELECT c.*, cat.nome categoria, COALESCE((SELECT SUM(valor_pago) FROM pagamentos WHERE conta_id=c.id),0) pago FROM contas_pagar c LEFT JOIN categorias cat ON cat.id=c.categoria_id ORDER BY c.vencimento`)
  .map((c) => ({ ...c, situacao: situacao(c.valor, c.pago, c.vencimento) })));
R('POST', '/api/contas-pagar', ({ body }) => {
  exigir(body?.descricao?.trim(), 'Informe a descrição.');
  exigir(inteiro(body.valor) && body.valor > 0, 'Informe o valor.');
  exigir(data(body.vencimento), 'Informe o vencimento.');
  const r = run('INSERT INTO contas_pagar(credor,descricao,categoria_id,valor,vencimento,recorrente,criado_em) VALUES(?,?,?,?,?,?,?)', body.credor ?? null, body.descricao.trim(), body.categoria_id ?? null, body.valor, body.vencimento, body.recorrente ? 1 : 0, agora());
  log('criar', 'conta_pagar', Number(r.lastInsertRowid), body);
  return { id: Number(r.lastInsertRowid) };
});
R('DELETE', '/api/contas-pagar/:id', ({ params }) => {
  exigir(!get('SELECT 1 x FROM pagamentos WHERE conta_id=?', params.id), 'Conta com pagamentos só pode ser mantida no histórico.', 409);
  run('DELETE FROM contas_pagar WHERE id=?', params.id); log('excluir', 'conta_pagar', Number(params.id), {});
  return { ok: true };
});
R('POST', '/api/contas-pagar/:id/pagar', ({ params, body }) => {
  const c = get('SELECT c.*, COALESCE((SELECT SUM(valor_pago) FROM pagamentos WHERE conta_id=c.id),0) pago FROM contas_pagar c WHERE id=?', params.id);
  exigir(c, 'Conta não encontrada.', 404);
  const saldo = c.valor - c.pago;
  exigir(saldo > 0, 'Conta já quitada.', 409);
  exigir(inteiro(body?.valor) && body.valor > 0 && body.valor <= saldo, 'Valor inválido: informe até o saldo em aberto.');
  exigir(body.forma_id, 'Escolha a forma de pagamento.');
  const dataPg = data(body.data) ? body.data : hoje();
  tx(() => {
    let lanc = null;
    if (body.pelo_caixa) {
      const cx = caixaAberto(); exigir(cx, 'Abra o caixa para pagar por ele.', 409);
      lanc = criarLancamento(cx, { tipo: 'saida', valor: body.valor, forma_id: body.forma_id, categoria_id: c.categoria_id, descricao: `Pagamento: ${c.descricao}` });
    }
    run('INSERT INTO pagamentos(conta_id,valor_pago,data_pagamento,forma_id,lancamento_id) VALUES(?,?,?,?,?)', c.id, body.valor, dataPg, body.forma_id, lanc);
    log('pagar', 'conta_pagar', c.id, { valor: body.valor });
    if (c.recorrente && body.valor === saldo) {
      const prox = new Date(c.vencimento + 'T12:00:00'); prox.setMonth(prox.getMonth() + 1);
      run('INSERT INTO contas_pagar(credor,descricao,categoria_id,valor,vencimento,recorrente,criado_em) VALUES(?,?,?,?,?,1,?)', c.credor, c.descricao, c.categoria_id, c.valor, prox.toISOString().slice(0, 10), agora());
    }
  });
  return { ok: true };
});

/* ---------- Vendas a prazo (contas a receber) ---------- */
function saldoAtualizado(c) {
  const saldo = c.valor - c.pago;
  if (saldo <= 0 || c.vencimento >= hoje()) return Math.max(saldo, 0);
  const dias = Math.floor((new Date(hoje()) - new Date(c.vencimento)) / 864e5);
  return Math.round(saldo + (saldo * regra('multa_pct')) / 100 + (saldo * regra('juros_mes_pct') * dias) / 3000);
}
R('GET', '/api/contas-receber', () => all(`SELECT c.*, f.nome forma_prevista, COALESCE((SELECT SUM(valor_recebido) FROM recebimentos WHERE conta_id=c.id),0) pago FROM contas_receber c LEFT JOIN formas_pagamento f ON f.id=c.forma_prevista_id ORDER BY c.vencimento`)
  .map((c) => ({ ...c, situacao: situacao(c.valor, c.pago, c.vencimento), saldo_atualizado: saldoAtualizado(c) })));
R('POST', '/api/contas-receber', ({ body }) => {
  exigir(body?.cliente?.trim() && body?.descricao?.trim(), 'Informe cliente e descrição.');
  exigir(inteiro(body.valor) && body.valor > 0, 'Informe o valor.');
  exigir(data(body.vencimento), 'Informe o vencimento.');
  const venda = data(body.data_venda) ? body.data_venda : hoje();
  exigir(body.vencimento >= venda, 'O vencimento não pode ser anterior à venda.');
  const prazo = regra('prazo_maximo_dias');
  if (prazo > 0) exigir((new Date(body.vencimento) - new Date(venda)) / 864e5 <= prazo, `Pela regra de vendas, o prazo máximo é de ${prazo} dias.`);
  const r = run('INSERT INTO contas_receber(cliente,descricao,valor,data_venda,vencimento,forma_prevista_id,criado_em) VALUES(?,?,?,?,?,?,?)', body.cliente.trim(), body.descricao.trim(), body.valor, venda, body.vencimento, body.forma_prevista_id ?? null, agora());
  log('criar', 'conta_receber', Number(r.lastInsertRowid), body);
  return { id: Number(r.lastInsertRowid) };
});
R('DELETE', '/api/contas-receber/:id', ({ params }) => {
  exigir(!get('SELECT 1 x FROM recebimentos WHERE conta_id=?', params.id), 'Venda com recebimentos só pode ser mantida no histórico.', 409);
  run('DELETE FROM contas_receber WHERE id=?', params.id); log('excluir', 'conta_receber', Number(params.id), {});
  return { ok: true };
});
R('POST', '/api/contas-receber/:id/receber', ({ params, body }) => {
  const c = get('SELECT c.*, COALESCE((SELECT SUM(valor_recebido) FROM recebimentos WHERE conta_id=c.id),0) pago FROM contas_receber c WHERE id=?', params.id);
  exigir(c, 'Venda não encontrada.', 404);
  const saldo = c.valor - c.pago;
  exigir(saldo > 0, 'Venda já quitada.', 409);
  exigir(inteiro(body?.valor) && body.valor > 0, 'Informe o valor recebido.');
  exigir(body.forma_id, 'Escolha a forma de recebimento.');
  const cx = caixaAberto(); exigir(cx, 'Abra o caixa: o valor recebido entra no caixa do dia.', 409);
  tx(() => {
    const lanc = criarLancamento(cx, { tipo: 'entrada', natureza: 'outro', valor: body.valor, forma_id: body.forma_id, descricao: `Recebimento: ${c.cliente} - ${c.descricao}` });
    run('INSERT INTO recebimentos(conta_id,valor_recebido,data_recebimento,forma_id,lancamento_id) VALUES(?,?,?,?,?)', c.id, body.valor, hoje(), body.forma_id, lanc);
    log('receber', 'conta_receber', c.id, { valor: body.valor });
  });
  return { ok: true };
});

/* ---------- Funcionários ---------- */
R('GET', '/api/funcionarios', () => all('SELECT * FROM funcionarios ORDER BY ativo DESC, nome'));
function validarFunc(b) {
  exigir(b?.nome?.trim() && b?.cpf?.trim() && b?.cargo?.trim(), 'Informe nome, CPF e cargo.');
  exigir(['CLT', 'diarista'].includes(b.vinculo), 'Informe o tipo de vínculo.');
  exigir(data(b.admissao), 'Informe a data de admissão.');
  exigir(b.vinculo === 'CLT' ? inteiro(b.salario_base) && b.salario_base > 0 : inteiro(b.valor_diaria) && b.valor_diaria > 0, b.vinculo === 'CLT' ? 'Informe o salário base.' : 'Informe o valor da diária.');
}
R('POST', '/api/funcionarios', ({ body }) => {
  validarFunc(body);
  try {
    const r = run('INSERT INTO funcionarios(nome,cpf,cargo,vinculo,admissao,salario_base,valor_diaria,dependentes,chave_pix) VALUES(?,?,?,?,?,?,?,?,?)', body.nome.trim(), body.cpf.trim(), body.cargo.trim(), body.vinculo, body.admissao, body.vinculo === 'CLT' ? body.salario_base : 0, body.vinculo === 'diarista' ? body.valor_diaria : 0, body.dependentes ?? 0, body.chave_pix ?? null);
    log('criar', 'funcionario', Number(r.lastInsertRowid), { nome: body.nome });
    return { id: Number(r.lastInsertRowid) };
  } catch { throw new ErroHttp('Já existe funcionário com esse CPF.', 409); }
});
R('PUT', '/api/funcionarios/:id', ({ params, body }) => {
  validarFunc(body);
  try {
    run('UPDATE funcionarios SET nome=?,cpf=?,cargo=?,vinculo=?,admissao=?,salario_base=?,valor_diaria=?,dependentes=?,chave_pix=?,ativo=? WHERE id=?', body.nome.trim(), body.cpf.trim(), body.cargo.trim(), body.vinculo, body.admissao, body.vinculo === 'CLT' ? body.salario_base : 0, body.vinculo === 'diarista' ? body.valor_diaria : 0, body.dependentes ?? 0, body.chave_pix ?? null, body.ativo === 0 ? 0 : 1, params.id);
  } catch { throw new ErroHttp('Já existe funcionário com esse CPF.', 409); }
  log('alterar', 'funcionario', Number(params.id), { nome: body.nome });
  return { ok: true };
});

/* ---------- Folha de pagamento ---------- */
function garantirItens(folha) {
  if (folha.situacao !== 'aberta') return;
  for (const f of all('SELECT id FROM funcionarios WHERE ativo=1')) run('INSERT OR IGNORE INTO folha_itens(folha_id,funcionario_id) VALUES(?,?)', folha.id, f.id);
}
function detalheFolha(id) {
  const folha = get('SELECT * FROM folhas WHERE id=?', id);
  exigir(folha, 'Folha não encontrada.', 404);
  garantirItens(folha);
  return {
    folha,
    itens: all('SELECT i.*, f.nome, f.cargo, f.vinculo, f.salario_base, f.valor_diaria FROM folha_itens i JOIN funcionarios f ON f.id=i.funcionario_id WHERE i.folha_id=? ORDER BY f.nome', id),
    eventos: all('SELECT * FROM eventos_folha WHERE folha_id=? ORDER BY id', id),
    loja: get("SELECT valor FROM config WHERE chave='loja'")?.valor,
  };
}
const folhaAberta = (id) => { const f = get('SELECT * FROM folhas WHERE id=?', id); exigir(f, 'Folha não encontrada.', 404); exigir(f.situacao === 'aberta', 'Folha fechada: o gestor precisa reabri-la.', 409); return f; };
R('GET', '/api/folhas', () => all('SELECT * FROM folhas ORDER BY competencia DESC'));
R('POST', '/api/folhas', ({ body }) => {
  exigir(mesOk(body?.competencia), 'Informe a competência (mês/ano).');
  let f = get('SELECT * FROM folhas WHERE competencia=?', body.competencia);
  if (!f) { const r = run('INSERT INTO folhas(competencia) VALUES(?)', body.competencia); log('criar', 'folha', Number(r.lastInsertRowid), body); f = { id: Number(r.lastInsertRowid) }; }
  return { id: f.id };
});
R('GET', '/api/folhas/:id', ({ params }) => detalheFolha(params.id));
R('PUT', '/api/folhas/:id/dias', ({ params, body }) => {
  folhaAberta(params.id);
  exigir(inteiro(body?.dias) && body.dias >= 0 && body.dias <= 31, 'Dias inválidos.');
  run('UPDATE folha_itens SET dias_trabalhados=? WHERE folha_id=? AND funcionario_id=?', body.dias, params.id, body.funcionario_id);
  return { ok: true };
});
R('POST', '/api/folhas/:id/eventos', ({ params, body }) => {
  folhaAberta(params.id);
  exigir(['provento', 'desconto'].includes(body?.tipo), 'Tipo inválido.');
  exigir(body.descricao?.trim() && inteiro(body.valor) && body.valor > 0, 'Informe descrição e valor.');
  const comissao = body.comissao ? 1 : 0;
  const r = run('INSERT INTO eventos_folha(folha_id,funcionario_id,tipo,descricao,valor,comissao,aprovado) VALUES(?,?,?,?,?,?,?)', params.id, body.funcionario_id, body.tipo, body.descricao.trim(), body.valor, comissao, comissao ? 0 : 1);
  log('criar', 'evento_folha', Number(r.lastInsertRowid), body);
  return { id: Number(r.lastInsertRowid) };
});
R('POST', '/api/eventos/:id/aprovar', ({ params, body }) => {
  const e = get('SELECT * FROM eventos_folha WHERE id=?', params.id); exigir(e, 'Evento não encontrado.', 404); folhaAberta(e.folha_id);
  run('UPDATE eventos_folha SET aprovado=? WHERE id=?', body?.aprovado ? 1 : 0, e.id);
  log(body?.aprovado ? 'aprovar' : 'revogar', 'comissao', e.id, { valor: e.valor });
  return { ok: true };
});
R('DELETE', '/api/eventos/:id', ({ params }) => {
  const e = get('SELECT * FROM eventos_folha WHERE id=?', params.id); exigir(e, 'Evento não encontrado.', 404); folhaAberta(e.folha_id);
  run('DELETE FROM eventos_folha WHERE id=?', e.id); log('excluir', 'evento_folha', e.id, {});
  return { ok: true };
});
R('POST', '/api/folhas/:id/calcular', ({ params }) => {
  const folha = folhaAberta(params.id); garantirItens(folha);
  const enc = tabelasEncargos();
  tx(() => {
    for (const item of all('SELECT * FROM folha_itens WHERE folha_id=?', folha.id)) {
      const func = get('SELECT * FROM funcionarios WHERE id=?', item.funcionario_id);
      const c = calcularItem(func, item, all('SELECT * FROM eventos_folha WHERE folha_id=? AND funcionario_id=?', folha.id, func.id), enc);
      run('UPDATE folha_itens SET base=?,proventos=?,descontos=?,inss=?,irrf=?,fgts=?,prov_13=?,prov_ferias=?,bruto=?,liquido=? WHERE id=?', c.base, c.proventos, c.descontos, c.inss, c.irrf, c.fgts, c.prov_13, c.prov_ferias, c.bruto, c.liquido, item.id);
    }
    log('calcular', 'folha', folha.id, { competencia: folha.competencia });
  });
  return { ok: true };
});
R('POST', '/api/folhas/:id/fechar', ({ params }) => {
  const f = folhaAberta(params.id);
  exigir(!get('SELECT 1 x FROM folha_itens WHERE folha_id=? AND bruto=0', f.id), 'Calcule a folha antes de fechar (há funcionários sem cálculo).', 409);
  run("UPDATE folhas SET situacao='fechada', fechada_em=? WHERE id=?", agora(), f.id); log('fechar', 'folha', f.id, { competencia: f.competencia });
  return { ok: true };
});
R('POST', '/api/folhas/:id/reabrir', ({ params }) => {
  run("UPDATE folhas SET situacao='aberta', fechada_em=NULL WHERE id=?", params.id); log('reabrir', 'folha', Number(params.id), {});
  return { ok: true };
});
R('POST', '/api/folhas/:id/itens/:item/pagar', ({ params, body }) => {
  const f = get('SELECT * FROM folhas WHERE id=?', params.id); exigir(f?.situacao === 'fechada', 'Feche a folha antes de registrar o pagamento.', 409);
  exigir(body?.forma_id, 'Escolha a forma de pagamento.');
  run('UPDATE folha_itens SET pago_em=?, pago_forma_id=? WHERE id=? AND folha_id=?', data(body.data) ? body.data : hoje(), body.forma_id, params.item, params.id);
  log('pagar', 'folha_item', Number(params.item), body);
  return { ok: true };
});

/* ---------- Estatísticas e meses ---------- */
R('GET', '/api/estatisticas', ({ query }) => {
  const meses = [3, 6, 9, 12].includes(Number(query.meses)) ? Number(query.meses) : 3;
  return estatisticas(meses, mesOk(query.mes) ? query.mes : null);
});
R('PUT', '/api/vendas-diarias/:dia', ({ params, body }) => {
  exigir(data(params.dia), 'Dia inválido.');
  exigir(inteiro(body?.quantidade) && body.quantidade >= 0, 'Informe uma quantidade válida.');
  exigir(!get('SELECT 1 x FROM meses_fechados WHERE mes=?', params.dia.slice(0, 7)), 'Mês fechado: reabra o mês para alterar.', 409);
  const antes = tabelaDiaria(params.dia.slice(0, 7)).find((l) => l.dia === params.dia);
  run('INSERT INTO vendas_diarias(dia,quantidade,editado_em) VALUES(?,?,?) ON CONFLICT(dia) DO UPDATE SET quantidade=excluded.quantidade, editado_em=excluded.editado_em', params.dia, body.quantidade, agora());
  log('editar', 'vendas_diarias', null, { dia: params.dia, antes: antes?.quantidade, depois: body.quantidade });
  return { ok: true };
});
R('DELETE', '/api/vendas-diarias/:dia', ({ params }) => {
  exigir(!get('SELECT 1 x FROM meses_fechados WHERE mes=?', params.dia.slice(0, 7)), 'Mês fechado: reabra o mês para alterar.', 409);
  run('DELETE FROM vendas_diarias WHERE dia=?', params.dia); log('editar', 'vendas_diarias', null, { dia: params.dia, voltou_ao_calculado: true });
  return { ok: true };
});
R('POST', '/api/meses/:mes/fechar', ({ params }) => {
  exigir(mesOk(params.mes) && params.mes <= mesAtual(), 'Mês inválido.');
  run('INSERT OR REPLACE INTO meses_fechados(mes,fechado_em) VALUES(?,?)', params.mes, agora()); log('fechar', 'mes', null, { mes: params.mes });
  return { ok: true };
});
R('POST', '/api/meses/:mes/reabrir', ({ params }) => {
  run('DELETE FROM meses_fechados WHERE mes=?', params.mes); log('reabrir', 'mes', null, { mes: params.mes });
  return { ok: true };
});

/* ---------- Relatórios ---------- */
R('GET', '/api/relatorios/:tipo', ({ params, query }) => {
  const de = data(query.de) ? query.de : `${mesAtual()}-01`;
  const ate = data(query.ate) ? query.ate : hoje();
  const dePlus = `${ate}T99`;
  const T = {
    fluxo: ['Fluxo de caixa', ['Data', 'Tipo', 'Forma', 'Categoria', 'Descrição', 'Valor'], () => all("SELECT l.dia, l.tipo, f.nome forma, c.nome categoria, COALESCE(l.descricao,l.motivo,'') descricao, CASE WHEN l.tipo IN('saida','sangria') THEN -l.valor ELSE l.valor END valor FROM lancamentos l LEFT JOIN formas_pagamento f ON f.id=l.forma_id LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.estornado=0 AND l.tipo!='estorno' AND l.dia BETWEEN ? AND ? ORDER BY l.id", de, ate), [5]],
    fechamentos: ['Fechamentos de caixa', ['Aberto em', 'Fechado em', 'Fundo de troco', 'Esperado em dinheiro', 'Contado', 'Diferença', 'Justificativa'], () => all('SELECT aberto_em, fechado_em, valor_inicial, esperado_dinheiro, valor_contado, diferenca, COALESCE(justificativa,\'\') j FROM caixas WHERE fechado_em IS NOT NULL AND substr(fechado_em,1,10) BETWEEN ? AND ? ORDER BY id', de, ate), [2, 3, 4, 5]],
    pagar: ['Contas a pagar', ['Vencimento', 'Credor', 'Descrição', 'Categoria', 'Valor', 'Pago', 'Situação'], () => all(`SELECT c.vencimento, COALESCE(c.credor,'') credor, c.descricao, COALESCE(cat.nome,'') categoria, c.valor, COALESCE((SELECT SUM(valor_pago) FROM pagamentos WHERE conta_id=c.id),0) pago FROM contas_pagar c LEFT JOIN categorias cat ON cat.id=c.categoria_id WHERE c.vencimento BETWEEN ? AND ? ORDER BY c.vencimento`, de, ate).map((r) => ({ ...r, s: situacao(r.valor, r.pago, r.vencimento) })), [4, 5]],
    receber: ['Vendas a prazo (a receber)', ['Vencimento', 'Cliente', 'Descrição', 'Valor', 'Recebido', 'Situação'], () => all(`SELECT c.vencimento, c.cliente, c.descricao, c.valor, COALESCE((SELECT SUM(valor_recebido) FROM recebimentos WHERE conta_id=c.id),0) pago FROM contas_receber c WHERE c.vencimento BETWEEN ? AND ? ORDER BY c.vencimento`, de, ate).map((r) => ({ ...r, s: situacao(r.valor, r.pago, r.vencimento) })), [3, 4]],
    folha: ['Folha por competência', ['Competência', 'Funcionário', 'Vínculo', 'Bruto', 'Descontos', 'Líquido', 'Pago em'], () => all("SELECT fo.competencia, f.nome, f.vinculo, i.bruto, i.bruto-i.liquido descontos, i.liquido, COALESCE(i.pago_em,'') pago FROM folha_itens i JOIN folhas fo ON fo.id=i.folha_id JOIN funcionarios f ON f.id=i.funcionario_id WHERE i.bruto>0 AND fo.competencia BETWEEN ? AND ? ORDER BY fo.competencia, f.nome", de.slice(0, 7), ate.slice(0, 7)), [3, 4, 5]],
    categorias: ['Totais por categoria', ['Categoria', 'Tipo', 'Total'], () => all("SELECT COALESCE(c.nome,'Sem categoria') nome, CASE l.tipo WHEN 'entrada' THEN 'Entrada' ELSE 'Saída' END tipo, SUM(l.valor) total FROM lancamentos l LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.tipo IN('entrada','saida') AND l.estornado=0 AND l.dia BETWEEN ? AND ? GROUP BY c.id, l.tipo ORDER BY l.tipo, total DESC", de, ate), [2]],
  };
  const t = T[params.tipo]; exigir(t, 'Relatório inexistente.', 404);
  void dePlus;
  return { titulo: t[0], colunas: t[1], dinheiro: t[3], linhas: t[2]().map((r) => Object.values(r)), de, ate };
});

/* ---------- Auditoria e backup ---------- */
R('GET', '/api/auditoria', ({ query }) => {
  const de = data(query.de) ? query.de : '0000-01-01', ate = data(query.ate) ? query.ate : '9999-12-31';
  const filtroAcao = query.acao ? ' AND acao=?' : '';
  return all(`SELECT * FROM auditoria WHERE substr(quando,1,10) BETWEEN ? AND ?${filtroAcao} ORDER BY id DESC LIMIT 500`, de, ate, ...(query.acao ? [query.acao] : []));
});
export function exportarBackup() { bd.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); return fs.readFileSync(ARQUIVO_DB); }
export function importarBackup(buf) {
  exigir(buf.length > 100 && buf.subarray(0, 15).toString() === 'SQLite format 3', 'Arquivo de backup inválido.');
  const copia = `${ARQUIVO_DB}.antes-${Date.now()}`;
  bd.fechar(); fs.copyFileSync(ARQUIVO_DB, copia); fs.writeFileSync(ARQUIVO_DB, buf);
  try { bd.abrir(); get('SELECT COUNT(*) n FROM caixas'); } catch (e) { bd.fechar(); fs.copyFileSync(copia, ARQUIVO_DB); bd.abrir(); throw new ErroHttp('Backup inválido ou de versão incompatível; os dados atuais foram mantidos.'); }
  log('importar', 'backup', null, { bytes: buf.length });
}
void somaMeses;
