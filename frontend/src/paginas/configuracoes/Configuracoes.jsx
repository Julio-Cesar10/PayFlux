import { useDados } from '../../hooks/useDados.js';
import { useAviso } from '../../contextos/aviso.jsx';
import { api } from '../../servicos/api.js';
import RegrasDeVendas from './RegrasDeVendas.jsx';
import ListaDeCadastro from './ListaDeCadastro.jsx';
import TabelasDeEncargos from './TabelasDeEncargos.jsx';
import AlterarSenha from './AlterarSenha.jsx';
import BackupCriptografado from './BackupCriptografado.jsx';

export default function Configuracoes() {
  const [dados, carregar] = useDados('/config');
  const aviso = useAviso();
  if (!dados) return <p>Carregando…</p>;
  const regras = Object.fromEntries(dados.config.map((c) => [c.chave, c.valor]));

  const salvar = async (url, corpo, mensagem) => {
    try { await api(url, { method: 'PUT', body: corpo }); aviso(mensagem); await carregar(); return true; }
    catch (erro) { aviso(erro.message, true); return false; }
  };

  return (
    <>
      <RegrasDeVendas valores={regras} aoSalvar={(valores, mensagem) => salvar('/config', { regras: valores }, mensagem)} />
      <div className="duas">
        <ListaDeCadastro titulo="Formas de pagamento" itens={dados.formas} grupo="formas" aoMudar={carregar} />
        <ListaDeCadastro titulo="Categorias" itens={dados.categorias} grupo="categorias" comTipo aoMudar={carregar} />
      </div>
      <TabelasDeEncargos encargos={dados.encargos} fgts={regras.fgts_pct} deducaoDependente={regras.irrf_deducao_dependente}
        aoSalvarEncargos={(tabelas) => salvar('/encargos', tabelas, 'Tabelas de encargos salvas.')} aoSalvarRegras={(valores, mensagem) => salvar('/config', { regras: valores }, mensagem)} />
      <AlterarSenha />
      <BackupCriptografado />
    </>
  );
}
