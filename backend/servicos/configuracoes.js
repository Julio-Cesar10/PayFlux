// Regras de vendas, formas de pagamento, categorias e tabelas de encargos (tudo ajustável pelo gestor).
import { consultar, buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { agora } from '../dominio/datas.js';
import { ErroNegocio } from '../erros.js';
import { campo as c, validarValor } from '../validacao/validador.js';

// Regras que o sistema aplica; qualquer outra regra criada pelo gestor fica registrada para consulta.
const REGRAS_CONHECIDAS = {
  loja: c.texto({ max: 80 }),
  prazo_maximo_dias: c.inteiro({ min: 0, max: 3650 }),
  juros_mes_pct: c.numero({ min: 0, max: 100 }),
  multa_pct: c.numero({ min: 0, max: 100 }),
  fgts_pct: c.numero({ min: 0, max: 100 }),
  irrf_deducao_dependente: c.inteiro({ min: 0, max: 100000000 }),
};

export const regraNumerica = (chave) => Number(buscar('SELECT valor FROM config WHERE chave=?', chave)?.valor ?? 0);
export const nomeDaLoja = () => buscar("SELECT valor FROM config WHERE chave='loja'")?.valor ?? '';

export function tabelasDeEncargos() {
  const linhas = consultar('SELECT * FROM tabelas_encargos ORDER BY nome, faixa_ate');
  return {
    inss: linhas.filter((l) => l.nome === 'INSS'),
    irrf: linhas.filter((l) => l.nome === 'IRRF'),
    deducaoDependente: regraNumerica('irrf_deducao_dependente'),
    fgtsPct: regraNumerica('fgts_pct') || 8,
  };
}

export function listar() {
  return {
    config: consultar('SELECT chave, valor, alterado_em FROM config ORDER BY chave'),
    formas: consultar('SELECT * FROM formas_pagamento ORDER BY nome'),
    categorias: consultar('SELECT * FROM categorias ORDER BY tipo, nome'),
    encargos: tabelasDeEncargos(),
  };
}

export function salvarRegras(regras) {
  transacao(() => {
    for (const [chave, bruto] of Object.entries(regras)) {
      const valor = REGRAS_CONHECIDAS[chave] ? String(validarValor(REGRAS_CONHECIDAS[chave], bruto, `Regra "${chave}"`)) : bruto;
      const antes = buscar('SELECT valor FROM config WHERE chave=?', chave)?.valor;
      if (antes === valor) continue;
      executar('INSERT INTO config(chave,valor,alterado_em) VALUES(?,?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, alterado_em=excluded.alterado_em', chave, valor, agora());
      registrar('alterar', 'regra', null, { regra: chave, antes, depois: valor });
    }
  });
}

export function salvarEncargos({ inss, irrf }) {
  transacao(() => {
    executar('DELETE FROM tabelas_encargos');
    for (const [nome, faixas] of [['INSS', inss], ['IRRF', irrf]]) {
      for (const f of faixas) executar('INSERT INTO tabelas_encargos(nome,faixa_ate,aliquota,deducao) VALUES(?,?,?,?)', nome, f.faixa_ate, f.aliquota, f.deducao);
    }
    registrar('alterar', 'tabelas_encargos', null, 'Tabelas de INSS e IRRF atualizadas');
  });
}

const TABELAS = { formas: 'formas_pagamento', categorias: 'categorias' };

export function criarCadastro(grupo, dados) {
  try {
    const r = grupo === 'formas'
      ? executar('INSERT INTO formas_pagamento(nome) VALUES(?)', dados.nome)
      : executar('INSERT INTO categorias(nome,tipo) VALUES(?,?)', dados.nome, dados.tipo);
    registrar('criar', TABELAS[grupo], r.id, dados);
    return { id: r.id };
  } catch (erro) {
    if (String(erro.message).includes('UNIQUE')) throw new ErroNegocio('Esse nome já existe.', 409);
    throw erro;
  }
}

export function alterarAtivo(grupo, id, ativo) {
  const r = executar(`UPDATE ${TABELAS[grupo]} SET ativo=? WHERE id=?`, ativo ? 1 : 0, id);
  if (!r.alteracoes) throw new ErroNegocio('Cadastro não encontrado.', 404);
  registrar('alterar', TABELAS[grupo], id, { ativo });
}
