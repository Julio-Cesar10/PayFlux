import { Cartao, Formulario } from '../../componentes';
import { api } from '../../servicos/api.js';
import { useAviso } from '../../contextos/aviso.jsx';

export default function AlterarSenha() {
  const aviso = useAviso();
  const alterar = async ({ atual, nova, confirma }) => {
    if (nova !== confirma) throw new Error('A confirmação não confere com a nova senha.');
    await api('/auth/senha', { method: 'POST', body: { atual, nova } });
    aviso('Senha alterada.');
  };
  return (
    <Cartao titulo="Alterar senha">
      <Formulario limpar rotulo="Alterar senha" enviar={alterar} campos={[
        { k: 'atual', rotulo: 'Senha atual', tipo: 'password', req: true },
        { k: 'nova', rotulo: 'Nova senha (mínimo 8 caracteres)', tipo: 'password', req: true },
        { k: 'confirma', rotulo: 'Repita a nova senha', tipo: 'password', req: true },
      ]} />
    </Cartao>
  );
}
