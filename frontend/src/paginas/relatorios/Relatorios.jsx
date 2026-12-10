import { useState } from 'react';
import { Cartao, Tabela } from '../../componentes';
import { useAviso } from '../../contextos/aviso.jsx';
import { api } from '../../servicos/api.js';
import { reais, dataBR, horaBR, mesISO, hojeISO, paraInput } from '../../utilitarios/formatacao.js';
import { baixarCSV } from '../../utilitarios/csv.js';

const RELATORIOS = { fluxo: 'Fluxo de caixa', fechamentos: 'Fechamentos de caixa', pagar: 'Contas a pagar', receber: 'Vendas a prazo (a receber)', folha: 'Folha por competência', categorias: 'Totais por categoria' };
const SIT = { quitada: 'Quitada', atraso: 'Em atraso', pendente: 'Pendente' };

export default function Relatorios() {
  const [tipo, setTipo] = useState('fluxo');
  const [de, setDe] = useState(`${mesISO()}-01`);
  const [ate, setAte] = useState(hojeISO());
  const [r, setR] = useState(null);
  const aviso = useAviso();
  const gerar = async () => { try { setR(await api(`/relatorios/${tipo}?de=${de}&ate=${ate}`)); } catch (e) { aviso(e.message, true); } };
  const fmt = (v, i) => {
    if (r.dinheiro.includes(i)) return reais(v);
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.length > 10 ? horaBR(v) : dataBR(v);
    return SIT[v] ?? v;
  };
  return (
    <>
      <Cartao titulo="Relatórios">
        <div className="form">
          <label><span>Relatório</span><select value={tipo} onChange={(e) => { setTipo(e.target.value); setR(null); }}>{Object.entries(RELATORIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label><span>De</span><input type="date" value={de} onChange={(e) => setDe(e.target.value)} /></label>
          <label><span>Até</span><input type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></label>
          <div className="botoes"><button className="primario" onClick={gerar}>Gerar</button></div>
        </div>
      </Cartao>
      {r && (
        <Cartao titulo={`${r.titulo} · ${dataBR(r.de)} a ${dataBR(r.ate)}`} className="imprimir" acoes={<>
          <button onClick={() => baixarCSV(`payflux-${tipo}.csv`, r.colunas, r.linhas.map((l) => l.map((v, i) => (r.dinheiro.includes(i) ? paraInput(v) : v))))}>Exportar planilha (CSV)</button>
          <button onClick={() => window.print()}>Imprimir / PDF</button></>}>
          <Tabela vazio="Nada encontrado no período." colunas={r.colunas.map((t, i) => ({ t, n: r.dinheiro.includes(i), f: (l) => fmt(l[i], i) }))} linhas={r.linhas.map((l, i) => ({ id: i, ...l }))} />
        </Cartao>
      )}
    </>
  );
}
