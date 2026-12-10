import { useState } from 'react';
import { Cartao } from '../../componentes';
import { baixarArquivo, enviarArquivo } from '../../servicos/api.js';
import { useAviso } from '../../contextos/aviso.jsx';
import { confirmar } from '../../utilitarios/dialogos.js';

export default function BackupCriptografado() {
  const aviso = useAviso();
  const [frase, setFrase] = useState('');
  const fraseValida = frase.length >= 8;

  const exportar = async () => {
    try { await baixarArquivo('/backup/exportar', { frase }, 'payflux.pfbackup'); aviso('Backup criptografado baixado. Guarde também a frase.'); }
    catch (erro) { aviso(erro.message, true); }
  };
  const importar = async (evento) => {
    const arquivo = evento.target.files[0];
    evento.target.value = '';
    if (!arquivo || !confirmar('Importar substitui TODOS os dados atuais pelos do backup e encerra a sessão. Continuar?')) return;
    try {
      await enviarArquivo('/backup/importar', await arquivo.arrayBuffer(), frase);
      aviso('Backup importado. Entre novamente com o login e a senha da época do backup.');
      setTimeout(() => window.location.reload(), 1500);
    } catch (erro) { aviso(erro.message, true); }
  };

  return (
    <Cartao titulo="Backup criptografado">
      <p className="dica">O backup é protegido pela frase abaixo (mínimo 8 caracteres) e não pode ser lido sem ela. <b>Guarde a frase</b>: sem ela o backup não abre. Faça o backup ao fechar o caixa e guarde o arquivo fora do computador.</p>
      <div className="form">
        <label style={{ flex: '1 1 280px' }}><span>Frase do backup</span><input type="password" autoComplete="off" value={frase} onChange={(e) => setFrase(e.target.value)} /></label>
        <div className="botoes">
          <button className="primario" disabled={!fraseValida} onClick={exportar}>Baixar backup</button>
          <label className={`botao ${fraseValida ? '' : 'desativado'}`}>Importar backup<input type="file" accept=".pfbackup" hidden disabled={!fraseValida} onChange={importar} /></label>
        </div>
      </div>
    </Cartao>
  );
}
