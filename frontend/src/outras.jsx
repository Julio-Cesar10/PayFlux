import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, useAviso, confirmar } from './ui.jsx';
import { useDados, useAcao } from './hooks.js';
import { api, reais, dataBR, horaBR, mesISO, hojeISO, baixarCSV, paraInput, centavos } from './util.js';

const RELATORIOS = { fluxo: 'Fluxo de caixa', fechamentos: 'Fechamentos de caixa', pagar: 'Contas a pagar', receber: 'Vendas a prazo (a receber)', folha: 'Folha por competência', categorias: 'Totais por categoria' };
const SIT = { quitada: 'Quitada', atraso: 'Em atraso', pendente: 'Pendente' };

export function Relatorios() {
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

const NOMES = { loja: 'Nome da loja', prazo_maximo_dias: 'Prazo máximo das vendas a prazo (dias)', juros_mes_pct: 'Juros por atraso (% ao mês)', multa_pct: 'Multa por atraso (%)', irrf_deducao_dependente: 'Dedução por dependente no IRRF (centavos)', fgts_pct: 'FGTS (%)' };

export function Configuracoes() {
  const [c, carregar] = useDados('/config');
  const acao = useAcao(carregar);
  const aviso = useAviso();
  const [nova, setNova] = useState({ chave: '', valor: '' });
  const [enc, setEnc] = useState(null);
  if (!c) return <p>Carregando…</p>;
  const conf = Object.fromEntries(c.config.map((x) => [x.chave, x.valor]));
  const salvarRegras = async (v) => { await acao('/config', { method: 'PUT', body: v }, 'Regras salvas.'); };
  const e = enc ?? { inss: c.encargos.inss.map((f) => ({ ...f })), irrf: c.encargos.irrf.map((f) => ({ ...f })) };
  const mudar = (tab, i, k, v) => setEnc({ ...e, [tab]: e[tab].map((f, j) => (j === i ? { ...f, [k]: v } : f)) });
  const salvarEnc = async () => {
    const conv = (l) => l.map((f) => ({ faixa_ate: typeof f.faixa_ate === 'string' ? centavos(f.faixa_ate) : f.faixa_ate, aliquota: Number(String(f.aliquota).replace(',', '.')), deducao: typeof f.deducao === 'string' ? centavos(f.deducao) : f.deducao }));
    if (await acao('/encargos', { method: 'PUT', body: { inss: conv(e.inss), irrf: conv(e.irrf) } }, 'Tabelas de encargos salvas.')) setEnc(null);
  };
  const celula = (tab, i, k, f) => <input className="mini larga" value={typeof f[k] === 'number' && k !== 'aliquota' ? (f[k] >= 99999999999 ? 'sem limite' : paraInput(f[k])) : f[k]} disabled={k === 'faixa_ate' && f.faixa_ate >= 99999999999} onChange={(ev) => mudar(tab, i, k, ev.target.value)} />;
  const importar = async (ev) => {
    const arq = ev.target.files[0]; if (!arq || !confirmar('Importar substitui TODOS os dados atuais pelos do backup. Continuar?')) return;
    const r = await fetch('/api/backup/importar', { method: 'POST', body: await arq.arrayBuffer() });
    if (r.ok) { aviso('Backup importado. A página será recarregada.'); setTimeout(() => location.reload(), 1200); } else aviso((await r.json()).erro, true);
  };
  const regrasExtras = Object.keys(conf).filter((k) => !NOMES[k]);
  return (
    <>
      <Cartao titulo="Regras de vendas e dados da loja">
        <p className="dica">As regras de vendas são do gestor: altere quando quiser. As mudanças valem para as vendas feitas a partir daí e ficam registradas na auditoria. Prazo máximo, juros e multa são aplicados pelo sistema nas vendas a prazo; as demais regras que você criar ficam registradas para consulta.</p>
        <Formulario key={JSON.stringify(conf)} rotulo="Salvar regras" inicial={conf} enviar={salvarRegras}
          campos={[...Object.keys(NOMES).filter((k) => !['irrf_deducao_dependente', 'fgts_pct'].includes(k)).map((k) => ({ k, rotulo: NOMES[k], req: true })), ...regrasExtras.map((k) => ({ k, rotulo: k.replace(/_/g, ' ') }))]} />
        <h4>Nova regra</h4>
        <div className="form">
          <label><span>Nome (sem espaços, ex.: desconto_max_pct)</span><input value={nova.chave} onChange={(ev) => setNova({ ...nova, chave: ev.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} /></label>
          <label><span>Valor</span><input value={nova.valor} onChange={(ev) => setNova({ ...nova, valor: ev.target.value })} /></label>
          <div className="botoes"><button onClick={() => nova.chave && nova.valor && salvarRegras({ [nova.chave]: nova.valor }).then(() => setNova({ chave: '', valor: '' }))}>Adicionar regra</button></div>
        </div>
      </Cartao>
      <div className="duas">
        <Lista titulo="Formas de pagamento" itens={c.formas} rota="formas" acao={acao} />
        <Lista titulo="Categorias" itens={c.categorias} rota="categorias" acao={acao} tipos />
      </div>
      <Cartao titulo="Encargos da folha CLT" acoes={<button className="primario" onClick={salvarEnc}>Salvar tabelas</button>}>
        <p className="dica"><b>Atenção:</b> os valores iniciais são exemplos (tabelas de 2025). Confira e atualize com o contador antes de usar a folha. Valores em reais; alíquotas em %.</p>
        <div className="duas">
          {[['inss', 'INSS (progressivo, faixas acumuladas)'], ['irrf', 'IRRF (alíquota − dedução)']].map(([tab, t]) => (
            <div key={tab}><h4>{t}</h4>
              <table><thead><tr><th>Até (R$)</th><th>Alíquota %</th>{tab === 'irrf' && <th>Dedução (R$)</th>}</tr></thead>
                <tbody>{e[tab].map((f, i) => <tr key={i}><td>{celula(tab, i, 'faixa_ate', f)}</td><td>{celula(tab, i, 'aliquota', f)}</td>{tab === 'irrf' && <td>{celula(tab, i, 'deducao', f)}</td>}</tr>)}</tbody></table></div>))}
        </div>
        <div className="form" style={{ marginTop: 12 }}>
          <label><span>FGTS (%)</span><input defaultValue={conf.fgts_pct} onBlur={(ev) => ev.target.value !== conf.fgts_pct && salvarRegras({ fgts_pct: ev.target.value })} /></label>
          <label><span>Dedução por dependente no IRRF (R$)</span><input defaultValue={paraInput(Number(conf.irrf_deducao_dependente))} onBlur={(ev) => { const v = centavos(ev.target.value); if (v != null && String(v) !== conf.irrf_deducao_dependente) salvarRegras({ irrf_deducao_dependente: v }); }} /></label>
        </div>
      </Cartao>
      <Cartao titulo="Alterar senha">
        <Formulario limpar rotulo="Alterar senha" campos={[{ k: 'atual', rotulo: 'Senha atual', tipo: 'password', req: true }, { k: 'nova', rotulo: 'Nova senha (mínimo 6 caracteres)', tipo: 'password', req: true }, { k: 'confirma', rotulo: 'Repita a nova senha', tipo: 'password', req: true }]}
          enviar={async (v) => { if (v.nova !== v.confirma) throw new Error('A confirmação não confere com a nova senha.'); await api('/auth/senha', { method: 'POST', body: { atual: v.atual, nova: v.nova } }); aviso('Senha alterada.'); }} />
      </Cartao>
      <Cartao titulo="Backup e restauração">
        <p className="dica">Faça o backup ao fechar o caixa e guarde o arquivo em um pen drive ou outro computador. O arquivo contém todos os dados do sistema.</p>
        <div className="botoes"><a className="botao primario" href="/api/backup">Baixar backup</a><label className="botao">Importar backup<input type="file" accept=".db" hidden onChange={importar} /></label></div>
      </Cartao>
    </>
  );
}

function Lista({ titulo, itens, rota, acao, tipos }) {
  return (
    <Cartao titulo={titulo}>
      <Formulario limpar rotulo="Adicionar" campos={[{ k: 'nome', rotulo: 'Nome', req: true }, ...(tipos ? [{ k: 'tipo', rotulo: 'Tipo', tipo: 'select', req: true, opcoes: [{ v: 'receita', t: 'Receita' }, { v: 'despesa', t: 'Despesa' }] }] : [])]}
        enviar={async (v) => { await acao(`/${rota}`, { method: 'POST', body: v }, 'Adicionado.'); }} />
      <Tabela linhas={itens} colunas={[{ t: 'Nome', f: (i) => <span className={i.ativo ? '' : 'riscado'}>{i.nome}</span> }, ...(tipos ? [{ t: 'Tipo', f: (i) => i.tipo }] : []),
        { t: '', f: (i) => <button className="link" onClick={() => acao(`/${rota}/${i.id}`, { method: 'PUT', body: { ativo: !i.ativo } })}>{i.ativo ? 'Desativar' : 'Reativar'}</button> }]} />
    </Cartao>
  );
}

export function Auditoria() {
  const [f, setF] = useState({ de: '', ate: '', acao: '' });
  const q = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();
  const [lista] = useDados(`/auditoria?${q}`);
  return (
    <Cartao titulo="Auditoria" acoes={<div className="filtros">
      <input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /><input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />
      <select value={f.acao} onChange={(e) => setF({ ...f, acao: e.target.value })}><option value="">Todas as ações</option>{['criar', 'alterar', 'editar', 'excluir', 'lançar', 'estornar', 'abrir', 'fechar', 'reabrir', 'pagar', 'receber', 'calcular', 'aprovar', 'entrar', 'importar'].map((a) => <option key={a}>{a}</option>)}</select></div>}>
      <Tabela vazio="Nenhum registro." linhas={lista ?? []} colunas={[{ t: 'Quando', f: (l) => horaBR(l.quando) }, { t: 'Ação', f: (l) => <Selo tipo="aviso">{l.acao}</Selo> }, { t: 'Item', f: (l) => `${l.entidade}${l.entidade_id ? ` #${l.entidade_id}` : ''}` }, { t: 'Detalhes', f: (l) => <small>{l.detalhes}</small> }]} />
    </Cartao>
  );
}
