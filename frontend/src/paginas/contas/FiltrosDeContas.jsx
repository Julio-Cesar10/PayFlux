export function FiltrosDeContas({ f, setF }) {
  return (
    <div className="filtros">
      <input placeholder="Buscar…" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} />
      <select value={f.sit} onChange={(e) => setF({ ...f, sit: e.target.value })}><option value="">Todas</option><option value="pendente">Pendentes</option><option value="atraso">Em atraso</option><option value="quitada">Quitadas</option></select>
    </div>
  );
}
