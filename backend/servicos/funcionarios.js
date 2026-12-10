// Funcionários. CPF e chave PIX ficam cifrados no banco; o CPF tem índice cego para impedir duplicidade.
import { consultar, buscar, executar } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { cofre } from '../seguranca/cofre.js';
import { mascararCpf } from '../validacao/cpf.js';
import { ErroNegocio, exigir } from '../erros.js';

const paraSaida = (f, completo) => {
  const cpf = cofre.decifrar(f.cpf);
  const { cpf_indice, ...resto } = f;
  return { ...resto, cpf: completo ? cpf : mascararCpf(cpf), chave_pix: completo ? cofre.decifrar(f.chave_pix) : null };
};

export const listar = () => consultar('SELECT * FROM funcionarios ORDER BY ativo DESC, nome').map((f) => paraSaida(f, false));

export function obter(id) {
  const f = buscar('SELECT * FROM funcionarios WHERE id=?', id);
  exigir(f, 'Funcionário não encontrado.', 404);
  return paraSaida(f, true);
}

const valores = (d) => [d.nome, cofre.cifrar(d.cpf), cofre.indice(d.cpf), d.cargo, d.vinculo, d.admissao,
  d.vinculo === 'CLT' ? d.salario_base : 0, d.vinculo === 'diarista' ? d.valor_diaria : 0, d.dependentes, cofre.cifrar(d.chave_pix)];

function tratarCpfDuplicado(erro) {
  if (String(erro.message).includes('UNIQUE')) throw new ErroNegocio('Já existe funcionário com esse CPF.', 409);
  throw erro;
}

export function criar(dados) {
  try {
    const { id } = executar('INSERT INTO funcionarios(nome,cpf,cpf_indice,cargo,vinculo,admissao,salario_base,valor_diaria,dependentes,chave_pix) VALUES(?,?,?,?,?,?,?,?,?,?)', ...valores(dados));
    registrar('criar', 'funcionario', id, { nome: dados.nome });
    return { id };
  } catch (erro) { return tratarCpfDuplicado(erro); }
}

export function atualizar(id, dados) {
  exigir(buscar('SELECT 1 x FROM funcionarios WHERE id=?', id), 'Funcionário não encontrado.', 404);
  try {
    executar('UPDATE funcionarios SET nome=?,cpf=?,cpf_indice=?,cargo=?,vinculo=?,admissao=?,salario_base=?,valor_diaria=?,dependentes=?,chave_pix=?,ativo=? WHERE id=?',
      ...valores(dados), dados.ativo ? 1 : 0, id);
  } catch (erro) { tratarCpfDuplicado(erro); }
  registrar('alterar', 'funcionario', id, { nome: dados.nome });
}

// Protege registros de versões antigas (CPF e PIX ainda em texto aberto). Roda a cada entrada, é rápido.
export function protegerPendentes() {
  for (const f of consultar('SELECT id, cpf, chave_pix FROM funcionarios WHERE cpf_indice IS NULL')) {
    const cpf = f.cpf.replace(/\D/g, '');
    executar('UPDATE funcionarios SET cpf=?, cpf_indice=?, chave_pix=? WHERE id=?', cofre.cifrar(cpf), cofre.indice(cpf), cofre.cifrar(cofre.decifrar(f.chave_pix)), f.id);
  }
}
