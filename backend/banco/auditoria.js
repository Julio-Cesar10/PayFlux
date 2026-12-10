// Registro e consulta do histórico de ações (auditoria).
import { consultar, executar } from './conexao.js';
import { agora } from '../dominio/datas.js';

export function registrar(acao, entidade, entidadeId, detalhes = {}) {
  executar('INSERT INTO auditoria(quando,acao,entidade,entidade_id,detalhes) VALUES(?,?,?,?,?)',
    agora(), acao, entidade, entidadeId ?? null, typeof detalhes === 'string' ? detalhes : JSON.stringify(detalhes));
}

export function listar({ de = '0000-01-01', ate = '9999-12-31', acao = null }) {
  const filtroAcao = acao ? ' AND acao=?' : '';
  return consultar(`SELECT * FROM auditoria WHERE substr(quando,1,10) BETWEEN ? AND ?${filtroAcao} ORDER BY id DESC LIMIT 500`,
    de, ate, ...(acao ? [acao] : []));
}
