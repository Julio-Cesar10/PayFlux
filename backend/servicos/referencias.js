// Conferência de referências (o id informado precisa existir e estar ativo).
import { buscar } from '../banco/conexao.js';
import { exigir } from '../erros.js';

export const exigirFormaAtiva = (id) => exigir(buscar('SELECT 1 x FROM formas_pagamento WHERE id=? AND ativo=1', id), 'Forma de pagamento inválida ou desativada.');
export function exigirCategoriaAtiva(id) {
  if (id != null) exigir(buscar('SELECT 1 x FROM categorias WHERE id=? AND ativo=1', id), 'Categoria inválida ou desativada.');
}
export const exigirFuncionarioAtivo = (id) => exigir(buscar('SELECT 1 x FROM funcionarios WHERE id=? AND ativo=1', id), 'Funcionário inválido ou desligado.');
