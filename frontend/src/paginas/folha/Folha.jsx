import { useState } from 'react';
import { Cartao, Tabela, Selo } from '../../componentes';
import { useDados } from '../../hooks/useDados.js';
import { useAviso } from '../../contextos/aviso.jsx';
import { api } from '../../servicos/api.js';
import { mesISO, mesBR } from '../../utilitarios/formatacao.js';
import { DetalheDaFolha } from './DetalheDaFolha.jsx';

export default function Folha() {
  const [comp, setComp] = useState(mesISO());
  const [lista, recLista] = useDados('/folhas');
  const [formas] = useDados('/config');
  const [id, setId] = useState(null);
  const aviso = useAviso();
  const abrir = async () => { try { const r = await api('/folhas', { method: 'POST', body: { competencia: comp } }); setId(r.id); recLista(); } catch (e) { aviso(e.message, true); } };
  return (
    <>
      <Cartao titulo="Folha de pagamento">
        <div className="form">
          <label style={{ flex: '0 1 200px' }}><span>Competência</span><input type="month" value={comp} onChange={(e) => e.target.value && setComp(e.target.value)} /></label>
          <div className="botoes"><button className="primario" onClick={abrir}>Abrir folha de {mesBR(comp)}</button></div>
        </div>
        <Tabela vazio="Nenhuma folha criada." linhas={lista ?? []} colunas={[{ t: 'Competência', f: (f) => mesBR(f.competencia) }, { t: 'Situação', f: (f) => <Selo tipo={f.situacao === 'fechada' ? 'ok' : 'aviso'}>{f.situacao}</Selo> }, { t: '', f: (f) => <button className="link" onClick={() => setId(f.id)}>Abrir</button> }]} />
      </Cartao>
      {id && <DetalheDaFolha key={id} id={id} formas={formas?.formas.filter((f) => f.ativo) ?? []} aoMudar={recLista} />}
    </>
  );
}
