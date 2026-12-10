// Recuperação de acesso: redefine a senha com o CÓDIGO DE RECUPERAÇÃO (mostrado no primeiro acesso). Mantém os dados.
// Uso: node backend/redefinir-senha.js CODIGO NOVA_SENHA [novo_login]
// Alternativa sem expor a senha na linha de comando: variáveis PAYFLUX_CODIGO, PAYFLUX_NOVA_SENHA e PAYFLUX_NOVO_LOGIN.
import { abrir, fechar } from './banco/conexao.js';
import { redefinirComCodigo } from './servicos/autenticacao.js';
import { configuracao } from './configuracao.js';
import { validar, campo, esquema } from './validacao/validador.js';

const argumentos = process.argv.slice(2);
const codigo = argumentos[0] ?? process.env.PAYFLUX_CODIGO;
const nova = argumentos[1] ?? process.env.PAYFLUX_NOVA_SENHA;
const login = argumentos[2] ?? process.env.PAYFLUX_NOVO_LOGIN;
try {
  const dados = validar(esquema({
    codigo: { ...campo.texto({ max: 40 }), obrigatorio: true, rotulo: 'Código de recuperação' },
    nova: { ...campo.texto({ min: configuracao.senhaMinima, max: 200, preservar: true }), obrigatorio: true, rotulo: 'Nova senha' },
    login: { ...campo.texto({ max: 60, formato: /^[\w.@-]+$/ }), rotulo: 'Login' },
  }), { codigo, nova, login });
  abrir();
  redefinirComCodigo(dados);
  console.log('Senha redefinida com sucesso. Os dados foram mantidos.');
} catch (erro) {
  console.error(`Não foi possível redefinir: ${erro.message}\nUso: node backend/redefinir-senha.js CODIGO NOVA_SENHA [novo_login]`);
  process.exitCode = 1;
} finally { fechar(); }
