import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario } from '../../componentes';
import { useDados, useAcao } from '../../hooks/useDados.js';
import { useAviso } from '../../contextos/aviso.jsx';
import { api } from '../../servicos/api.js';
import { reais, dataBR } from '../../utilitarios/formatacao.js';

const VINCULOS = [{ v: 'CLT', t: 'CLT' }, { v: 'diarista', t: 'Diarista' }];

function camposDoFuncionario(editando) {
  return [
    { k: 'nome', rotulo: 'Nome', req: true }, { k: 'cpf', rotulo: 'CPF', req: true }, { k: 'cargo', rotulo: 'Cargo', req: true },
    { k: 'vinculo', rotulo: 'Vínculo', tipo: 'select', req: true, opcoes: VINCULOS },
    { k: 'admissao', rotulo: 'Admissão', tipo: 'date', req: true },
    { k: 'salario_base', rotulo: 'Salário base', tipo: 'moeda', req: true, se: (v) => v.vinculo === 'CLT' },
    { k: 'valor_diaria', rotulo: 'Valor da diária', tipo: 'moeda', req: true, se: (v) => v.vinculo === 'diarista' },
    { k: 'dependentes', rotulo: 'Dependentes (IRRF)', tipo: 'number', min: 0, max: 20, se: (v) => v.vinculo === 'CLT' },
    { k: 'chave_pix', rotulo: 'Chave PIX' },
    ...(editando ? [{ k: 'ativo', rotulo: 'Ativo', tipo: 'checkbox' }] : []),
  ];
}

export default function Funcionarios() {
  const [lista, carregar] = useDados('/funcionarios');
  const acao = useAcao(carregar);
  const aviso = useAviso();
  const [editando, setEditando] = useState(null);
  if (!lista) return <p>Carregando…</p>;

  // O CPF completo e a chave PIX só são buscados quando o gestor vai editar.
  const editar = async (funcionario) => {
    try { setEditando(await api(`/funcionarios/${funcionario.id}`)); window.scrollTo(0, 0); }
    catch (erro) { aviso(erro.message, true); }
  };
  const salvar = async (dados) => {
    const corpo = { ...dados, ativo: editando ? !!dados.ativo : true };
    const resposta = editando
      ? await acao(`/funcionarios/${editando.id}`, { method: 'PUT', body: corpo }, 'Funcionário atualizado.')
      : await acao('/funcionarios', { method: 'POST', body: corpo }, 'Funcionário cadastrado.');
    if (resposta && editando) setEditando(null);
  };

  return (
    <>
      <Cartao titulo={editando ? `Editar: ${editando.nome}` : 'Novo funcionário'} acoes={editando && <button onClick={() => setEditando(null)}>Cancelar edição</button>}>
        <Formulario key={editando?.id ?? 'novo'} campos={camposDoFuncionario(editando)} inicial={editando ? { ...editando, ativo: !!editando.ativo } : { dependentes: 0 }}
          limpar={!editando} rotulo={editando ? 'Salvar alterações' : 'Cadastrar'} enviar={salvar} />
      </Cartao>
      <Cartao titulo="Funcionários">
        <Tabela vazio="Nenhum funcionário cadastrado." linhas={lista} colunas={[
          { t: 'Nome', f: (f) => f.nome }, { t: 'CPF', f: (f) => f.cpf }, { t: 'Cargo', f: (f) => f.cargo },
          { t: 'Vínculo', f: (f) => <Selo tipo={f.vinculo === 'CLT' ? 'ok' : 'aviso'}>{f.vinculo}</Selo> }, { t: 'Admissão', f: (f) => dataBR(f.admissao) },
          { t: 'Salário / diária', n: true, f: (f) => reais(f.vinculo === 'CLT' ? f.salario_base : f.valor_diaria) },
          { t: 'Situação', f: (f) => (f.ativo ? 'Ativo' : <Selo tipo="neg">Desligado</Selo>) },
          { t: '', f: (f) => <button className="link" onClick={() => editar(f)}>Editar</button> },
        ]} />
      </Cartao>
    </>
  );
}
