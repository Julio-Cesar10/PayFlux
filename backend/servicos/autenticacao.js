// Autenticação do gestor, cofre de chaves e recuperação de senha.
import { buscar, executar, transacao } from '../banco/conexao.js';
import { registrar } from '../banco/auditoria.js';
import { cofre } from '../seguranca/cofre.js';
import { gerarHash, conferirSenha } from '../seguranca/senhas.js';
import { abrirChave, criarChaveDosDados, criarCodigoDeRecuperacao, normalizarCodigo, protegerChave } from '../seguranca/chavesDeAcesso.js';
import { limitadorDeTentativas } from '../seguranca/limitadorDeTentativas.js';
import { ErroNegocio, exigir } from '../erros.js';
import { protegerPendentes } from './funcionarios.js';

const buscarUsuario = () => buscar('SELECT * FROM usuarios ORDER BY id LIMIT 1');
const gravarCofre = (nome, valor) => executar('INSERT OR REPLACE INTO cofre(nome,valor) VALUES(?,?)', nome, valor);
const lerCofre = (nome) => buscar('SELECT valor FROM cofre WHERE nome=?', nome)?.valor;

function guardarChaves(chaveDosDados, senha, codigo) {
  gravarCofre('chave_senha', protegerChave(senha, chaveDosDados));
  gravarCofre('chave_recuperacao', protegerChave(normalizarCodigo(codigo), chaveDosDados));
}

export const estado = () => ({ configurado: !!buscarUsuario() });

export function configurar({ login, senha }) {
  exigir(!buscarUsuario(), 'O administrador já foi configurado.', 409);
  const chave = criarChaveDosDados();
  const codigo = criarCodigoDeRecuperacao();
  transacao(() => {
    const { id } = executar('INSERT INTO usuarios(login,senha_hash) VALUES(?,?)', login, gerarHash(senha));
    guardarChaves(chave, senha, codigo);
    registrar('criar', 'usuario', id, { login });
  });
  return { codigoRecuperacao: codigo };
}

// Abre o cofre com a senha. Bancos de versões antigas ganham cofre e código de recuperação na primeira entrada.
function abrirCofre(senha) {
  const protegida = lerCofre('chave_senha');
  if (protegida) { cofre.abrir(abrirChave(senha, protegida)); protegerPendentes(); return {}; }
  const chave = criarChaveDosDados();
  const codigo = criarCodigoDeRecuperacao();
  transacao(() => { guardarChaves(chave, senha, codigo); cofre.abrir(chave); protegerPendentes(); });
  return { codigoRecuperacao: codigo };
}

export function entrar({ login, senha }) {
  limitadorDeTentativas.verificar();
  const usuario = buscarUsuario();
  if (!usuario || usuario.login !== login || !conferirSenha(senha, usuario.senha_hash)) {
    limitadorDeTentativas.registrarFalha();
    throw new ErroNegocio('Login ou senha incorretos.', 401);
  }
  limitadorDeTentativas.registrarSucesso();
  const resultado = abrirCofre(senha);
  registrar('entrar', 'usuario', usuario.id);
  return resultado;
}

export function alterarSenha({ atual, nova }) {
  limitadorDeTentativas.verificar();
  const usuario = buscarUsuario();
  if (!conferirSenha(atual, usuario.senha_hash)) {
    limitadorDeTentativas.registrarFalha();
    throw new ErroNegocio('A senha atual está incorreta.', 403);
  }
  limitadorDeTentativas.registrarSucesso();
  const chave = abrirChave(atual, lerCofre('chave_senha'));
  transacao(() => {
    executar('UPDATE usuarios SET senha_hash=? WHERE id=?', gerarHash(nova), usuario.id);
    gravarCofre('chave_senha', protegerChave(nova, chave));
    registrar('alterar', 'usuario', usuario.id, { senha: 'alterada' });
  });
}

// Recuperação (linha de comando): exige o código de recuperação mostrado no primeiro acesso.
export function redefinirComCodigo({ codigo, nova, login }) {
  limitadorDeTentativas.verificar();
  const usuario = buscarUsuario();
  exigir(usuario, 'Ainda não existe administrador.', 409);
  const protegida = lerCofre('chave_recuperacao');
  exigir(protegida, 'Entre no sistema uma vez para gerar o código de recuperação.', 409);
  let chave;
  try { chave = abrirChave(normalizarCodigo(codigo), protegida); }
  catch { limitadorDeTentativas.registrarFalha(); throw new ErroNegocio('Código de recuperação incorreto.', 403); }
  transacao(() => {
    executar('UPDATE usuarios SET senha_hash=?, login=? WHERE id=?', gerarHash(nova), login ?? usuario.login, usuario.id);
    gravarCofre('chave_senha', protegerChave(nova, chave));
    registrar('alterar', 'usuario', usuario.id, { senha: 'redefinida com o código de recuperação' });
  });
}
