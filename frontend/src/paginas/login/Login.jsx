import { Formulario } from '../../componentes';
import { api } from '../../servicos/api.js';

// Primeiro acesso: cria o administrador. Depois: entrada com login e senha.
export default function Login({ configurado, aoEntrar }) {
  const entrar = async (dados) => {
    let codigoRecuperacao = null;
    if (!configurado) codigoRecuperacao = (await api('/auth/configurar', { method: 'POST', body: dados })).codigoRecuperacao;
    const resposta = await api('/auth/login', { method: 'POST', body: dados });
    aoEntrar(codigoRecuperacao ?? resposta.codigoRecuperacao ?? null);
  };
  return (
    <div className="login">
      <div className="caixa-login">
        <img src="/logo.png" alt="O Rei dos Salgados" />
        <div className="sistema-nome">PayFlux</div>
        <h2>{configurado ? 'Entrar' : 'Primeiro acesso: crie o administrador'}</h2>
        <Formulario rotulo={configurado ? 'Entrar' : 'Criar e entrar'} enviar={entrar} campos={[
          { k: 'login', rotulo: 'Login', req: true, largura: '1 1 100%' },
          { k: 'senha', rotulo: configurado ? 'Senha' : 'Senha (mínimo 8 caracteres)', tipo: 'password', req: true, largura: '1 1 100%' },
        ]} />
      </div>
    </div>
  );
}
