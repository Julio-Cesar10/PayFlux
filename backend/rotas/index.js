// Registro de todas as rotas da API.
import { rotasDeAcesso } from './acesso.js';
import { rotasDoCaixa } from './caixa.js';
import { rotasDeConfiguracoes } from './configuracoes.js';
import { rotasDeContas } from './contas.js';
import { rotasDeEstatisticas } from './estatisticas.js';
import { rotasDeFuncionarios } from './funcionarios.js';
import { rotasDaFolha } from './folha.js';
import { rotasDeRelatorios } from './relatorios.js';
import { rotasDoSistema } from './sistema.js';

export function registrarRotas(roteador) {
  [rotasDeAcesso, rotasDeConfiguracoes, rotasDoCaixa, rotasDeContas, rotasDeFuncionarios, rotasDaFolha, rotasDeEstatisticas, rotasDeRelatorios, rotasDoSistema]
    .forEach((registrar) => registrar(roteador));
}
