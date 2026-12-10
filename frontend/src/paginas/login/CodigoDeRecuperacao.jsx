import { useState } from 'react';

// Mostrado uma única vez: sem este código não há como recuperar a senha mantendo os dados.
export default function CodigoDeRecuperacao({ codigo, aoConfirmar }) {
  const [anotado, setAnotado] = useState(false);
  return (
    <div className="login">
      <div className="caixa-login">
        <img src="/logo.png" alt="O Rei dos Salgados" />
        <div className="sistema-nome">PayFlux</div>
        <h2>Guarde seu código de recuperação</h2>
        <p className="dica">Se você esquecer a senha, este código é a <b>única</b> forma de redefini-la sem perder os dados. Anote em papel e guarde em local seguro, fora do computador. Ele <b>não será mostrado de novo</b>.</p>
        <p className="codigo">{codigo}</p>
        <label className="check"><input type="checkbox" checked={anotado} onChange={(e) => setAnotado(e.target.checked)} /> Já anotei e guardei o código</label>
        <div className="botoes" style={{ marginTop: 12 }}>
          <button onClick={() => window.print()}>Imprimir</button>
          <button className="primario" disabled={!anotado} onClick={aoConfirmar}>Continuar</button>
        </div>
      </div>
    </div>
  );
}
