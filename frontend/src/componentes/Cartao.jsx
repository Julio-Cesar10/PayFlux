export const Cartao = ({ titulo, acoes, children, className = '' }) => (
  <section className={`cartao ${className}`}>
    {(titulo || acoes) && <header><h3>{titulo}</h3><div className="acoes">{acoes}</div></header>}
    {children}
  </section>
);
