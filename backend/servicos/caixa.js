// Caixa: abertura, lançamentos, estorno e fechamento.
import { consultar, buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { agora, hoje } from '../dominio/datas.js';
import { exigir } from '../erros.js';
import { exigirFormaAtiva, exigirCategoriaAtiva } from './referencias.js';

export const caixaAberto = () => buscar('SELECT * FROM caixas WHERE fechado_em IS NULL');
const idDoDinheiro = () => buscar("SELECT id FROM formas_pagamento WHERE lower(nome)='dinheiro'")?.id;

function resumir(caixa) {
  const lancamentos = consultar(`SELECT l.*, f.nome forma, c.nome categoria FROM lancamentos l
    LEFT JOIN formas_pagamento f ON f.id=l.forma_id LEFT JOIN categorias c ON c.id=l.categoria_id WHERE l.caixa_id=? ORDER BY l.id DESC`, caixa.id);
  const dinheiro = idDoDinheiro();
  const porForma = {};
  let entradas = 0, saidas = 0, esperadoDinheiro = caixa.valor_inicial;
  for (const l of lancamentos.filter((x) => !x.estornado && x.tipo !== 'estorno')) {
    const emDinheiro = l.forma_id === dinheiro;
    if (l.tipo === 'entrada') { entradas += l.valor; porForma[l.forma] = (porForma[l.forma] ?? 0) + l.valor; if (emDinheiro) esperadoDinheiro += l.valor; }
    else if (l.tipo === 'saida') { saidas += l.valor; porForma[l.forma] = (porForma[l.forma] ?? 0) - l.valor; if (emDinheiro) esperadoDinheiro -= l.valor; }
    else if (l.tipo === 'sangria') esperadoDinheiro -= l.valor;
    else if (l.tipo === 'suprimento') esperadoDinheiro += l.valor;
  }
  return { caixa, lancamentos, entradas, saidas, porForma, esperadoDinheiro };
}

export const atual = () => { const caixa = caixaAberto(); return caixa ? resumir(caixa) : { caixa: null }; };
export const historico = () => consultar('SELECT * FROM caixas ORDER BY id DESC LIMIT 60');
export function detalhe(id) {
  const caixa = buscar('SELECT * FROM caixas WHERE id=?', id);
  exigir(caixa, 'Caixa não encontrado.', 404);
  return resumir(caixa);
}

export function abrir({ valor_inicial }) {
  exigir(!caixaAberto(), 'Já existe um caixa aberto. Feche-o antes de abrir outro.', 409);
  const { id } = executar('INSERT INTO caixas(aberto_em,valor_inicial) VALUES(?,?)', agora(), valor_inicial);
  registrar('abrir', 'caixa', id, { valor_inicial });
  return { id };
}

// Também usado por pagamentos e recebimentos que passam pelo caixa.
export function registrarLancamento(caixa, { tipo, natureza, valor, forma_id, categoria_id, descricao, motivo }) {
  const movimentaValores = tipo === 'sangria' || tipo === 'suprimento';
  if (movimentaValores) exigir(motivo, 'Motivo: é obrigatório para sangria e suprimento.');
  else { exigir(forma_id, 'Forma de pagamento: é obrigatória.'); exigirFormaAtiva(forma_id); }
  exigirCategoriaAtiva(categoria_id);
  const { id } = executar(`INSERT INTO lancamentos(caixa_id,tipo,natureza,valor,forma_id,categoria_id,descricao,motivo,criado_em,dia) VALUES(?,?,?,?,?,?,?,?,?,?)`,
    caixa.id, tipo, tipo === 'entrada' ? (natureza === 'venda' ? 'venda' : 'outro') : null, valor, forma_id ?? null, categoria_id ?? null, descricao ?? null, motivo ?? null, agora(), hoje());
  registrar('lançar', 'lancamento', id, { tipo, valor, natureza });
  return id;
}

export function lancar(dados) {
  const caixa = caixaAberto();
  exigir(caixa, 'Abra o caixa antes de lançar valores.', 409);
  return { id: registrarLancamento(caixa, dados) };
}

export function estornar(id, { motivo }) {
  const caixa = caixaAberto();
  exigir(caixa, 'Só é possível estornar com o caixa aberto.', 409);
  const lancamento = buscar('SELECT * FROM lancamentos WHERE id=?', id);
  exigir(lancamento && lancamento.caixa_id === caixa.id, 'Lançamento não pertence ao caixa aberto.', 409);
  exigir(!lancamento.estornado && lancamento.tipo !== 'estorno', 'Lançamento já estornado.', 409);
  transacao(() => {
    executar('UPDATE lancamentos SET estornado=1 WHERE id=?', id);
    executar("INSERT INTO lancamentos(caixa_id,tipo,valor,forma_id,descricao,motivo,estornado_de,criado_em,dia) VALUES(?,'estorno',?,?,?,?,?,?,?)",
      caixa.id, lancamento.valor, lancamento.forma_id, `Estorno do lançamento #${id}`, motivo, id, agora(), hoje());
    registrar('estornar', 'lancamento', id, { motivo, valor: lancamento.valor });
  });
}

export function fechar({ valor_contado, justificativa }) {
  const caixa = caixaAberto();
  exigir(caixa, 'Não há caixa aberto.', 409);
  const { esperadoDinheiro } = resumir(caixa);
  const diferenca = valor_contado - esperadoDinheiro;
  if (diferenca !== 0) exigir(justificativa, 'Há diferença no fechamento: informe a justificativa.');
  executar('UPDATE caixas SET fechado_em=?, valor_contado=?, esperado_dinheiro=?, diferenca=?, justificativa=? WHERE id=?',
    agora(), valor_contado, esperadoDinheiro, diferenca, justificativa, caixa.id);
  registrar('fechar', 'caixa', caixa.id, { esperado: esperadoDinheiro, contado: valor_contado, diferenca });
  return { diferenca, esperado: esperadoDinheiro };
}
