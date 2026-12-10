export const Modal = ({ titulo, fechar, children }) => (
  <div className="fundo" onClick={fechar}><div className="modal" onClick={(e) => e.stopPropagation()}><header><h3>{titulo}</h3><button className="link" onClick={fechar}>✕</button></header>{children}</div></div>
);
