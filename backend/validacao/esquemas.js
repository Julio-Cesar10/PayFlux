// Regras de validação de cada operação da API (executadas no servidor, independentemente da interface).
import { campo as c, esquema } from './validador.js';

const exigido = (regra, rotulo) => ({ ...regra, rotulo, obrigatorio: true });
const rotulado = (regra, rotulo) => ({ ...regra, rotulo });
const descricao = (rotulo = 'Descrição') => rotulado(c.texto({ max: 200 }), rotulo);
const forma = (obrigatoria) => ({ ...c.id(), rotulo: 'Forma de pagamento', obrigatorio: obrigatoria });

export const acesso = {
  configurar: esquema({ login: exigido(c.texto({ max: 60, formato: /^[\w.@-]+$/ }), 'Login'), senha: exigido(c.texto({ min: 8, max: 200, preservar: true }), 'Senha') }),
  entrar: esquema({ login: exigido(c.texto({ max: 60 }), 'Login'), senha: exigido(c.texto({ max: 200, preservar: true }), 'Senha') }),
  alterarSenha: esquema({ atual: exigido(c.texto({ max: 200, preservar: true }), 'Senha atual'), nova: exigido(c.texto({ min: 8, max: 200, preservar: true }), 'Nova senha') }),
};

export const cadastros = {
  nome: esquema({ nome: exigido(c.texto({ max: 60 }), 'Nome') }),
  categoria: esquema({ nome: exigido(c.texto({ max: 60 }), 'Nome'), tipo: exigido(c.opcoes(['receita', 'despesa']), 'Tipo') }),
  ativo: esquema({ ativo: exigido(c.booleano(), 'Ativo') }),
  regras: esquema({ regras: exigido(c.mapa({ chave: /^[a-z0-9_]{1,40}$/ }), 'Regras') }),
  faixa: esquema({
    faixa_ate: exigido(c.inteiro({ min: 1, max: 99999999999 }), 'Faixa até'),
    aliquota: exigido(c.numero({ min: 0, max: 100 }), 'Alíquota'),
    deducao: { ...c.inteiro({ min: 0, max: 99999999999 }), rotulo: 'Dedução', padrao: 0 },
  }),
};
cadastros.encargos = esquema({
  inss: exigido(c.lista(cadastros.faixa, { min: 1, max: 15 }), 'Tabela do INSS'),
  irrf: exigido(c.lista(cadastros.faixa, { min: 1, max: 15 }), 'Tabela do IRRF'),
});

export const caixa = {
  abrir: esquema({ valor_inicial: exigido(c.dinheiro({ min: 0 }), 'Fundo de troco') }),
  lancamento: esquema({
    tipo: exigido(c.opcoes(['entrada', 'saida', 'sangria', 'suprimento']), 'Tipo'),
    natureza: rotulado(c.opcoes(['venda', 'outro']), 'Natureza'),
    valor: exigido(c.dinheiro(), 'Valor'), forma_id: forma(false),
    categoria_id: rotulado(c.id(), 'Categoria'), descricao: descricao(), motivo: rotulado(c.texto({ max: 200 }), 'Motivo'),
  }),
  estorno: esquema({ motivo: exigido(c.texto({ max: 200 }), 'Motivo do estorno') }),
  fechar: esquema({ valor_contado: exigido(c.dinheiro({ min: 0 }), 'Dinheiro contado'), justificativa: rotulado(c.texto({ max: 300 }), 'Justificativa') }),
};

export const contas = {
  pagar: esquema({
    credor: rotulado(c.texto({ max: 100 }), 'Credor'), descricao: exigido(c.texto({ max: 200 }), 'Descrição'), categoria_id: rotulado(c.id(), 'Categoria'),
    valor: exigido(c.dinheiro(), 'Valor'), vencimento: exigido(c.data(), 'Vencimento'), recorrente: { ...c.booleano(), rotulo: 'Repetir todo mês', padrao: false },
  }),
  baixaPagamento: esquema({ valor: exigido(c.dinheiro(), 'Valor pago'), data: rotulado(c.data(), 'Data'), forma_id: forma(true), pelo_caixa: { ...c.booleano(), rotulo: 'Pelo caixa', padrao: false } }),
  receber: esquema({
    cliente: exigido(c.texto({ max: 100 }), 'Cliente'), descricao: exigido(c.texto({ max: 200 }), 'Descrição'), valor: exigido(c.dinheiro(), 'Valor'),
    data_venda: rotulado(c.data(), 'Data da venda'), vencimento: exigido(c.data(), 'Vencimento'), forma_prevista_id: rotulado(c.id(), 'Forma prevista'),
  }, [(d) => (d.data_venda && d.vencimento < d.data_venda ? 'Vencimento: não pode ser anterior à data da venda.' : null)]),
  baixaRecebimento: esquema({ valor: exigido(c.dinheiro(), 'Valor recebido'), forma_id: forma(true) }),
};

export const funcionarios = {
  dados: esquema({
    nome: exigido(c.texto({ max: 100 }), 'Nome'), cpf: exigido(c.cpf(), 'CPF'), cargo: exigido(c.texto({ max: 60 }), 'Cargo'),
    vinculo: exigido(c.opcoes(['CLT', 'diarista']), 'Vínculo'), admissao: exigido(c.data(), 'Admissão'),
    salario_base: rotulado(c.dinheiro(), 'Salário base'), valor_diaria: rotulado(c.dinheiro(), 'Valor da diária'),
    dependentes: { ...c.inteiro({ min: 0, max: 20 }), rotulo: 'Dependentes', padrao: 0 }, chave_pix: rotulado(c.texto({ max: 80 }), 'Chave PIX'),
    ativo: { ...c.booleano(), rotulo: 'Ativo', padrao: true },
  }, [
    (d) => (d.vinculo === 'CLT' && !d.salario_base ? 'Salário base: é obrigatório para CLT.' : null),
    (d) => (d.vinculo === 'diarista' && !d.valor_diaria ? 'Valor da diária: é obrigatório para diarista.' : null),
  ]),
};

export const folha = {
  abrir: esquema({ competencia: exigido(c.mes(), 'Competência') }),
  dias: esquema({ funcionario_id: exigido(c.id(), 'Funcionário'), dias: exigido(c.inteiro({ min: 0, max: 31 }), 'Dias trabalhados') }),
  evento: esquema({
    funcionario_id: exigido(c.id(), 'Funcionário'), tipo: exigido(c.opcoes(['provento', 'desconto']), 'Tipo'),
    descricao: descricao(), valor: exigido(c.dinheiro(), 'Valor'), comissao: { ...c.booleano(), rotulo: 'Comissão', padrao: false },
  }, [(d) => (d.descricao ? null : 'Descrição: é obrigatória.')]),
  aprovacao: esquema({ aprovado: exigido(c.booleano(), 'Aprovado') }),
  pagamento: esquema({ forma_id: forma(true), data: rotulado(c.data(), 'Data') }),
};

export const consultas = {
  vendaDiaria: esquema({ quantidade: exigido(c.inteiro({ min: 0, max: 100000 }), 'Quantidade') }),
  estatisticas: esquema({ meses: { ...c.opcoes([3, 6, 9, 12]), rotulo: 'Período', padrao: 3 }, mes: rotulado(c.mes(), 'Mês') }),
  periodo: esquema({ de: rotulado(c.data(), 'De'), ate: rotulado(c.data(), 'Até') }),
  auditoria: esquema({ de: rotulado(c.data(), 'De'), ate: rotulado(c.data(), 'Até'), acao: rotulado(c.texto({ max: 20, formato: /^[a-zçã]+$/ }), 'Ação') }),
};

export const backup = {
  exportar: esquema({ frase: exigido(c.texto({ min: 8, max: 200, preservar: true }), 'Frase do backup') }),
};
