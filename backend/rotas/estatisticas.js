// Rotas das estatísticas do painel e do fechamento de meses.
import * as estatisticas from '../servicos/estatisticas.js';
import { consultas } from '../validacao/esquemas.js';
import { validarValor, campo } from '../validacao/validador.js';

const conferirDia = (dia) => validarValor(campo.data(), dia, 'Dia');
const conferirMes = (mes) => validarValor(campo.mes(), mes, 'Mês');

export function rotasDeEstatisticas(r) {
  r.privada('GET', '/api/estatisticas', { consulta: consultas.estatisticas }, ({ consulta }) => estatisticas.obter({ meses: consulta.meses, mes: consulta.mes }));
  r.privada('PUT', '/api/vendas-diarias/:dia', { corpo: consultas.vendaDiaria }, ({ params, corpo }) => estatisticas.editarVendasDoDia(conferirDia(params.dia), corpo.quantidade));
  r.privada('DELETE', '/api/vendas-diarias/:dia', {}, ({ params }) => estatisticas.desfazerEdicaoDoDia(conferirDia(params.dia)));
  r.privada('POST', '/api/meses/:mes/fechar', {}, ({ params }) => estatisticas.fecharMes(conferirMes(params.mes)));
  r.privada('POST', '/api/meses/:mes/reabrir', {}, ({ params }) => estatisticas.reabrirMes(conferirMes(params.mes)));
}
