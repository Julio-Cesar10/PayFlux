// Ajustes de estrutura para bancos criados por versões anteriores (idempotentes).
function temColuna(conexao, tabela, coluna) {
  return conexao.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === coluna);
}
function adicionarColuna(conexao, tabela, coluna, tipo) {
  if (!temColuna(conexao, tabela, coluna)) conexao.exec(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${tipo}`);
}

export function migrar(conexao) {
  adicionarColuna(conexao, 'funcionarios', 'cpf_indice', 'TEXT');
}
