import { createContext, useContext, useState } from 'react';
import { centavos, paraInput } from './util.js';

export const AvisoCtx = createContext(() => {});
export const useAviso = () => useContext(AvisoCtx);

export const Cartao = ({ titulo, acoes, children, className = '' }) => (
  <section className={`cartao ${className}`}>
    {(titulo || acoes) && <header><h3>{titulo}</h3><div className="acoes">{acoes}</div></header>}
    {children}
  </section>
);

// colunas: [{ t: 'Título', f: (linha) => conteúdo, n: true (alinha à direita) }]
export function Tabela({ colunas, linhas, vazio = 'Nenhum registro.', rodape }) {
  return (
    <div className="rolagem">
      <table>
        <thead><tr>{colunas.map((c, i) => <th key={i} className={c.n ? 'n' : ''}>{c.t}</th>)}</tr></thead>
        <tbody>
          {linhas.length === 0 && <tr><td colSpan={colunas.length} className="vazio">{vazio}</td></tr>}
          {linhas.map((l, i) => <tr key={l.id ?? i}>{colunas.map((c, j) => <td key={j} className={c.n ? 'n' : ''}>{c.f(l, i)}</td>)}</tr>)}
        </tbody>
        {rodape && <tfoot>{rodape}</tfoot>}
      </table>
    </div>
  );
}

export const Selo = ({ tipo, children }) => <span className={`selo ${tipo}`}>{children}</span>;
export const Modal = ({ titulo, fechar, children }) => (
  <div className="fundo" onClick={fechar}><div className="modal" onClick={(e) => e.stopPropagation()}><header><h3>{titulo}</h3><button className="link" onClick={fechar}>✕</button></header>{children}</div></div>
);

// campos: [{ k, rotulo, tipo: text|number|moeda|date|month|select|checkbox|textarea, opcoes: [{v,t}], req, largura }]
export function Formulario({ campos, inicial = {}, enviar, rotulo = 'Salvar', limpar = false, extra }) {
  const [v, setV] = useState(() => Object.fromEntries(campos.map((c) => [c.k, c.tipo === 'moeda' ? paraInput(inicial[c.k]) : inicial[c.k] ?? (c.tipo === 'checkbox' ? false : '')])));
  const [ocupado, setOcupado] = useState(false);
  const aviso = useAviso();
  const visiveis = campos.filter((c) => !c.se || c.se(v));
  async function submit(e) {
    e.preventDefault();
    const saida = {};
    for (const c of visiveis) {
      let x = v[c.k];
      if (c.tipo === 'moeda') { x = x === '' ? null : centavos(x); if (x === null && c.req) return aviso(`Informe ${c.rotulo.toLowerCase()}.`, true); }
      else if (c.tipo === 'number') x = x === '' ? null : Number(x);
      else if (c.tipo === 'select' && c.num && x !== '') x = Number(x);
      else if (typeof x === 'string') x = x.trim();
      saida[c.k] = x === '' ? null : x;
    }
    setOcupado(true);
    try { await enviar(saida); if (limpar) setV(Object.fromEntries(campos.map((c) => [c.k, c.tipo === 'checkbox' ? false : '']))); }
    catch (err) { aviso(err.message, true); } finally { setOcupado(false); }
  }
  return (
    <form className="form" onSubmit={submit}>
      {visiveis.map((c) => (
        <label key={c.k} className={c.tipo === 'checkbox' ? 'check' : ''} style={{ flex: c.largura ?? '1 1 180px' }}>
          {c.tipo !== 'checkbox' && <span>{c.rotulo}{c.req && ' *'}</span>}
          {c.tipo === 'select' ? (
            <select value={v[c.k]} required={c.req} onChange={(e) => setV({ ...v, [c.k]: e.target.value })}>
              <option value="">{c.vazio ?? 'Selecione'}</option>{c.opcoes.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
          ) : c.tipo === 'checkbox' ? (
            <><input type="checkbox" checked={!!v[c.k]} onChange={(e) => setV({ ...v, [c.k]: e.target.checked })} /> {c.rotulo}</>
          ) : c.tipo === 'textarea' ? (
            <textarea value={v[c.k]} required={c.req} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
          ) : (
            <input type={c.tipo === 'moeda' ? 'text' : c.tipo ?? 'text'} inputMode={c.tipo === 'moeda' ? 'decimal' : undefined} placeholder={c.tipo === 'moeda' ? '0,00' : undefined}
              value={v[c.k]} required={c.req} min={c.min} max={c.max} step={c.step} autoComplete="off" onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
          )}
        </label>
      ))}
      <div className="botoes">{extra}<button className="primario" disabled={ocupado}>{ocupado ? 'Salvando…' : rotulo}</button></div>
    </form>
  );
}

export const confirmar = (msg) => window.confirm(msg);
