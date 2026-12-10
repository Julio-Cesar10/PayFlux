import { Cartao, Tabela, Formulario } from '../../componentes';
import { api } from '../../servicos/api.js';
import { useAviso } from '../../contextos/aviso.jsx';

// Formas de pagamento e categorias: cadastros que podem ser desativados, nunca apagados.
export default function ListaDeCadastro({ titulo, itens, grupo, comTipo, aoMudar }) {
  const aviso = useAviso();
  const executar = async (url, opcoes, mensagem) => {
    try { await api(url, opcoes); aviso(mensagem); await aoMudar(); } catch (erro) { aviso(erro.message, true); }
  };
  const campos = [{ k: 'nome', rotulo: 'Nome', req: true }, ...(comTipo ? [{ k: 'tipo', rotulo: 'Tipo', tipo: 'select', req: true, opcoes: [{ v: 'receita', t: 'Receita' }, { v: 'despesa', t: 'Despesa' }] }] : [])];
  return (
    <Cartao titulo={titulo}>
      <Formulario limpar rotulo="Adicionar" campos={campos} enviar={(v) => executar(`/cadastros/${grupo}`, { method: 'POST', body: v }, 'Adicionado.')} />
      <Tabela linhas={itens} colunas={[
        { t: 'Nome', f: (i) => <span className={i.ativo ? '' : 'riscado'}>{i.nome}</span> },
        ...(comTipo ? [{ t: 'Tipo', f: (i) => i.tipo }] : []),
        { t: '', f: (i) => <button className="link" onClick={() => executar(`/cadastros/${grupo}/${i.id}`, { method: 'PUT', body: { ativo: !i.ativo } }, i.ativo ? 'Desativado.' : 'Reativado.')}>{i.ativo ? 'Desativar' : 'Reativar'}</button> },
      ]} />
    </Cartao>
  );
}
