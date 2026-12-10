import { Tabela } from '../../componentes';
import { reais, horaBR } from '../../utilitarios/formatacao.js';

export function HistoricoDeCaixas({ lista }) {
  return <Tabela vazio="Nenhum caixa registrado." linhas={lista ?? []} colunas={[
    { t: 'Aberto em', f: (x) => horaBR(x.aberto_em) }, { t: 'Fechado em', f: (x) => horaBR(x.fechado_em) || '—' }, { t: 'Esperado', n: true, f: (x) => x.fechado_em ? reais(x.esperado_dinheiro) : '' },
    { t: 'Contado', n: true, f: (x) => x.fechado_em ? reais(x.valor_contado) : '' }, { t: 'Diferença', n: true, f: (x) => x.fechado_em ? <span className={x.diferenca < 0 ? 'neg' : ''}>{reais(x.diferenca)}</span> : '' }, { t: 'Justificativa', f: (x) => x.justificativa ?? '' }]} />;
}
