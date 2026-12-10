import { useState } from 'react';
import { Cartao, Tabela, Selo } from '../../componentes';
import { useDados, useAcao } from '../../hooks/useDados.js';
import { reais, dataBR, mesBR, mesISO } from '../../utilitarios/formatacao.js';
import { confirmar } from '../../utilitarios/dialogos.js';

export default function Painel({ ir }) {
  const [meses, setMeses] = useState(3);
  const [mesDia, setMesDia] = useState(mesISO());
  const [d, carregar] = useDados(`/estatisticas?meses=${meses}&mes=${mesDia}`);
  const [caixa] = useDados('/caixa/atual');
  const acao = useAcao(carregar);
  const [editando, setEditando] = useState(null);
  if (!d) return <p>Carregando…</p>;
  const { mensal, diario, resumo, categorias } = d;
  const totalDia = diario.linhas.reduce((s, l) => s + l.quantidade, 0);
  const formas = [...new Set(mensal.flatMap((m) => Object.keys(m.porForma)))];
  const salvarDia = async (dia, valor) => { if (await acao(`/vendas-diarias/${dia}`, { method: 'PUT', body: { quantidade: Number(valor) } }, 'Quantidade atualizada.')) setEditando(null); };

  return (
    <>
      <div className="grade">
        <div className="indicador"><span>Caixa</span><b>{caixa?.caixa ? 'Aberto' : 'Fechado'}</b><small>{caixa?.caixa ? `Dinheiro esperado: ${reais(caixa.esperadoDinheiro)}` : 'Abra o caixa para lançar vendas'}</small><button className="link" onClick={() => ir('caixa')}>Ir para o caixa →</button></div>
        <div className="indicador"><span>A pagar</span><b>{reais(resumo.pagarEm7)}</b><small>nos próximos 7 dias · em atraso: {reais(resumo.pagarAtraso)}</small><button className="link" onClick={() => ir('pagar')}>Contas a pagar →</button></div>
        <div className="indicador"><span>A receber</span><b>{reais(resumo.receberEm7)}</b><small>nos próximos 7 dias · em atraso: {reais(resumo.receberAtraso)}</small><button className="link" onClick={() => ir('receber')}>Vendas a prazo →</button></div>
        <div className="indicador"><span>Folha do mês</span><b>{reais(mensal.find((m) => m.mes === d.atual)?.folha.liquido)}</b><small>líquido calculado em {mesBR(d.atual)}</small><button className="link" onClick={() => ir('folha')}>Folha →</button></div>
      </div>

      <Cartao titulo={`Vendas por dia · ${mesBR(diario.mes)}`} acoes={<>
        <input type="month" value={mesDia} max={mesISO()} onChange={(e) => e.target.value && setMesDia(e.target.value)} />
        {diario.fechado
          ? <><Selo tipo="ok">Mês fechado</Selo><button onClick={() => confirmar('Reabrir este mês permite editar as vendas dos dias. Continuar?') && acao(`/meses/${diario.mes}/reabrir`, { method: 'POST' }, 'Mês reaberto.')}>Reabrir mês</button></>
          : <button className="primario" onClick={() => confirmar(`Fechar ${mesBR(diario.mes)}? Os dados passam para a tabela mensal.`) && acao(`/meses/${diario.mes}/fechar`, { method: 'POST' }, 'Mês fechado.')}>Fechar mês</button>}
      </>}>
        <p className="dica">Quantidade de vendas de cada dia (vendas lançadas no caixa e vendas a prazo). O gestor pode corrigir um dia; cada edição fica na auditoria.</p>
        <div className="rolagem altura">
          <Tabela colunas={[
            { t: 'Dia', f: (l) => dataBR(l.dia) },
            { t: 'Vendas', n: true, f: (l) => editando?.dia === l.dia
              ? <input className="mini" type="number" min="0" autoFocus defaultValue={l.quantidade} onKeyDown={(e) => { if (e.key === 'Enter') salvarDia(l.dia, e.target.value); if (e.key === 'Escape') setEditando(null); }} onBlur={(e) => salvarDia(l.dia, e.target.value)} />
              : <>{l.quantidade} {l.editado && <Selo tipo="aviso">editado</Selo>}</> },
            { t: 'Valor vendido', n: true, f: (l) => reais(l.valor) },
            { t: '', f: (l) => !diario.fechado && (<>
              <button className="link" onClick={() => setEditando(l)}>Editar</button>
              {l.editado && <button className="link" onClick={() => acao(`/vendas-diarias/${l.dia}`, { method: 'DELETE' }, 'Voltou ao valor calculado.')}>Desfazer</button>}</>) },
          ]} linhas={diario.linhas} rodape={<tr><th>Total do mês</th><th className="n">{totalDia}</th><th className="n">{reais(diario.linhas.reduce((s, l) => s + l.valor, 0))}</th><th /></tr>} />
        </div>
      </Cartao>

      <Cartao titulo="Vendas mensais" acoes={<label className="inline">Período
        <select value={meses} onChange={(e) => setMeses(Number(e.target.value))}>{[3, 6, 9, 12].map((n) => <option key={n} value={n}>Últimos {n} meses</option>)}</select></label>}>
        <Tabela colunas={[
          { t: 'Mês', f: (m) => mesBR(m.mes) },
          { t: 'Situação', f: (m) => m.fechado ? <Selo tipo="ok">Fechado</Selo> : <Selo tipo="aviso">Aberto</Selo> },
          { t: 'Vendas', n: true, f: (m) => m.vendas },
          { t: 'Valor total', n: true, f: (m) => reais(m.valor) },
          { t: 'Ticket médio', n: true, f: (m) => reais(m.ticket) },
          { t: 'Variação', n: true, f: (m) => m.variacao == null ? '—' : <span className={m.variacao >= 0 ? 'pos' : 'neg'}>{m.variacao > 0 ? '+' : ''}{m.variacao}%</span> },
        ]} linhas={mensal.map((m) => ({ ...m, id: m.mes }))} />
      </Cartao>

      <div className="duas">
        <Cartao titulo="Vendas por forma de pagamento">
          <Tabela colunas={[{ t: 'Mês', f: (m) => mesBR(m.mes) }, ...formas.map((f) => ({ t: f, n: true, f: (m) => reais(m.porForma[f] ?? 0) }))]} linhas={mensal.map((m) => ({ ...m, id: m.mes }))} />
        </Cartao>
        <Cartao titulo="Entradas, saídas e saldo (caixa)">
          <Tabela colunas={[{ t: 'Mês', f: (m) => mesBR(m.mes) }, { t: 'Entradas', n: true, f: (m) => reais(m.entradas) }, { t: 'Saídas', n: true, f: (m) => reais(m.saidas) },
            { t: 'Saldo', n: true, f: (m) => <span className={m.saldo >= 0 ? 'pos' : 'neg'}>{reais(m.saldo)}</span> }]} linhas={mensal.map((m) => ({ ...m, id: m.mes }))} />
        </Cartao>
      </div>
      <div className="duas">
        <Cartao titulo="Contas por vencimento no mês">
          <Tabela colunas={[{ t: 'Mês', f: (m) => mesBR(m.mes) },
            { t: 'A pagar em aberto', n: true, f: (m) => reais((m.pagar.pendente ?? 0) + (m.pagar.atraso ?? 0)) }, { t: 'Pagas', n: true, f: (m) => reais(m.pagar.quitada ?? 0) },
            { t: 'A receber em aberto', n: true, f: (m) => reais((m.receber.pendente ?? 0) + (m.receber.atraso ?? 0)) }, { t: 'Recebidas', n: true, f: (m) => reais(m.receber.quitada ?? 0) }]} linhas={mensal.map((m) => ({ ...m, id: m.mes }))} />
        </Cartao>
        <Cartao titulo="Folha e diferenças de caixa">
          <Tabela colunas={[{ t: 'Mês', f: (m) => mesBR(m.mes) }, { t: 'Func.', n: true, f: (m) => m.folha.funcionarios }, { t: 'Bruto', n: true, f: (m) => reais(m.folha.bruto) },
            { t: 'Descontos', n: true, f: (m) => reais(m.folha.descontos) }, { t: 'Líquido', n: true, f: (m) => reais(m.folha.liquido) },
            { t: 'Dif. caixa', n: true, f: (m) => <span className={m.diferencaCaixa < 0 ? 'neg' : ''}>{reais(m.diferencaCaixa)}</span> }]} linhas={mensal.map((m) => ({ ...m, id: m.mes }))} />
        </Cartao>
      </div>
      <Cartao titulo={`Maiores despesas no período (últimos ${meses} meses)`}>
        <Tabela colunas={[{ t: 'Categoria', f: (c) => c.nome }, { t: 'Total', n: true, f: (c) => reais(c.total) }]} linhas={categorias.map((c) => ({ ...c, id: c.nome }))} vazio="Sem despesas lançadas no período." />
      </Cartao>
    </>
  );
}
