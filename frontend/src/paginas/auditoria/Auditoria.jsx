import { useState } from 'react';
import { Cartao, Tabela, Selo } from '../../componentes';
import { useDados } from '../../hooks/useDados.js';
import { horaBR } from '../../utilitarios/formatacao.js';

export default function Auditoria() {
  const [f, setF] = useState({ de: '', ate: '', acao: '' });
  const q = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();
  const [lista] = useDados(`/auditoria?${q}`);
  return (
    <Cartao titulo="Auditoria" acoes={<div className="filtros">
      <input type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /><input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} />
      <select value={f.acao} onChange={(e) => setF({ ...f, acao: e.target.value })}><option value="">Todas as ações</option>{['criar', 'alterar', 'editar', 'excluir', 'lançar', 'estornar', 'abrir', 'fechar', 'reabrir', 'pagar', 'receber', 'calcular', 'aprovar', 'entrar', 'importar'].map((a) => <option key={a}>{a}</option>)}</select></div>}>
      <Tabela vazio="Nenhum registro." linhas={lista ?? []} colunas={[{ t: 'Quando', f: (l) => horaBR(l.quando) }, { t: 'Ação', f: (l) => <Selo tipo="aviso">{l.acao}</Selo> }, { t: 'Item', f: (l) => `${l.entidade}${l.entidade_id ? ` #${l.entidade_id}` : ''}` }, { t: 'Detalhes', f: (l) => <small>{l.detalhes}</small> }]} />
    </Cartao>
  );
}
