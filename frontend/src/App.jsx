import { useCallback, useEffect, useState } from 'react';
import { AvisoContexto } from './contextos/aviso.jsx';
import { Icone } from './componentes';
import { api } from './servicos/api.js';
import Login from './paginas/login/Login.jsx';
import CodigoDeRecuperacao from './paginas/login/CodigoDeRecuperacao.jsx';
import Painel from './paginas/painel/Painel.jsx';
import Caixa from './paginas/caixa/Caixa.jsx';
import ContasPagar from './paginas/contas/ContasPagar.jsx';
import ContasReceber from './paginas/contas/ContasReceber.jsx';
import Funcionarios from './paginas/funcionarios/Funcionarios.jsx';
import Folha from './paginas/folha/Folha.jsx';
import Relatorios from './paginas/relatorios/Relatorios.jsx';
import Configuracoes from './paginas/configuracoes/Configuracoes.jsx';
import Auditoria from './paginas/auditoria/Auditoria.jsx';

const PAGINAS = [
  { id: 'painel', titulo: 'Painel', icone: 'painel', Pagina: Painel },
  { id: 'caixa', titulo: 'Caixa', icone: 'caixa', Pagina: Caixa },
  { id: 'pagar', titulo: 'Contas a pagar', icone: 'pagar', Pagina: ContasPagar },
  { id: 'receber', titulo: 'Contas a receber', icone: 'receber', Pagina: ContasReceber },
  { id: 'func', titulo: 'Funcionários', icone: 'func', Pagina: Funcionarios },
  { id: 'folha', titulo: 'Folha de pagamento', icone: 'folha', Pagina: Folha },
  { id: 'relatorios', titulo: 'Relatórios', icone: 'relatorios', Pagina: Relatorios },
  { id: 'config', titulo: 'Configurações', icone: 'config', Pagina: Configuracoes },
  { id: 'auditoria', titulo: 'Auditoria', icone: 'auditoria', Pagina: Auditoria },
];

const lerPreferenciaDoMenu = () => { try { return localStorage.getItem('pf-menu') === '1'; } catch { return false; } };
const guardarPreferenciaDoMenu = (recolhido) => { try { localStorage.setItem('pf-menu', recolhido ? '1' : '0'); } catch { /* sem armazenamento */ } };

function TelaDeEncerramento() {
  return (
    <div className="login"><div className="caixa-login">
      <img src="/logo.png" alt="O Rei dos Salgados" /><div className="sistema-nome">PayFlux</div><h2>Sistema encerrado</h2>
      <p className="dica">Você já pode fechar esta aba. Para usar de novo, abra o atalho PayFlux.</p>
    </div></div>
  );
}

export default function App() {
  const [estado, setEstado] = useState(null);
  const [codigoPendente, setCodigoPendente] = useState(null);
  const [paginaAtual, setPaginaAtual] = useState('painel');
  const [aviso, setAviso] = useState(null);
  const [recolhido, setRecolhido] = useState(lerPreferenciaDoMenu);
  const [encerrado, setEncerrado] = useState(false);

  const mostrarAviso = useCallback((texto, erro = false) => {
    setAviso({ texto, erro });
    clearTimeout(window.__avisoTimer);
    window.__avisoTimer = setTimeout(() => setAviso(null), erro ? 6000 : 3500);
  }, []);
  const atualizarEstado = useCallback(() => api('/auth/estado').then(setEstado), []);
  useEffect(() => { atualizarEstado(); window.addEventListener('pf-sair', atualizarEstado); return () => window.removeEventListener('pf-sair', atualizarEstado); }, [atualizarEstado]);

  const alternarMenu = () => setRecolhido((atual) => { guardarPreferenciaDoMenu(!atual); return !atual; });
  const sair = async () => { await api('/auth/logout', { method: 'POST' }); atualizarEstado(); };
  const encerrar = async () => {
    if (!window.confirm('Encerrar o PayFlux? Para usar de novo, abra o atalho PayFlux.')) return;
    try { await api('/sistema/encerrar', { method: 'POST' }); } catch { /* o servidor já saiu */ }
    setEncerrado(true);
  };

  if (encerrado) return <TelaDeEncerramento />;
  if (!estado) return null;
  const { Pagina, titulo } = PAGINAS.find((p) => p.id === paginaAtual);

  return (
    <AvisoContexto.Provider value={mostrarAviso}>
      {codigoPendente ? <CodigoDeRecuperacao codigo={codigoPendente} aoConfirmar={() => { setCodigoPendente(null); atualizarEstado(); }} />
        : !estado.logado ? <Login configurado={estado.configurado} aoEntrar={(codigo) => (codigo ? setCodigoPendente(codigo) : atualizarEstado())} />
        : (
          <div className={`layout ${recolhido ? 'recolhido' : ''}`}>
            <nav>
              <div className="marca"><img src={recolhido ? '/icone.png' : '/logo.png'} alt="O Rei dos Salgados" />{!recolhido && <span className="sistema">PayFlux</span>}</div>
              <button className="recolher" onClick={alternarMenu} title={recolhido ? 'Expandir menu' : 'Recolher menu'}><Icone nome={recolhido ? 'expandir' : 'recolher'} /><span className="rotulo">Recolher menu</span></button>
              {PAGINAS.map((p) => (
                <button key={p.id} className={paginaAtual === p.id ? 'ativa' : ''} onClick={() => setPaginaAtual(p.id)} title={p.titulo}><Icone nome={p.icone} /><span className="rotulo">{p.titulo}</span></button>
              ))}
              <button className="sair" onClick={sair} title="Sair"><Icone nome="sair" /><span className="rotulo">Sair</span></button>
              <button onClick={encerrar} title="Encerrar o sistema"><Icone nome="encerrar" /><span className="rotulo">Encerrar sistema</span></button>
            </nav>
            <main><h1>{titulo}</h1><Pagina key={paginaAtual} ir={setPaginaAtual} /></main>
          </div>
        )}
      {aviso && <div className={`toast ${aviso.erro ? 'erro' : ''}`} role="status" onClick={() => setAviso(null)}>{aviso.texto}</div>}
    </AvisoContexto.Provider>
  );
}
