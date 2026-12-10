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
