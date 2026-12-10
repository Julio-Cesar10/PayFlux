import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, Modal } from '../../componentes';
import { useDados, useAcao } from '../../hooks/useDados.js';
import { reais, dataBR, mesBR, hojeISO } from '../../utilitarios/formatacao.js';
import { confirmar } from '../../utilitarios/dialogos.js';
import { Holerite } from './Holerite.jsx';

export function DetalheDaFolha({ id, formas, aoMudar }) {
  const [d, carregar] = useDados(`/folhas/${id}`);
  const acao = useAcao(async () => { await carregar(); aoMudar(); });
  const [evento, setEvento] = useState(null);
  const [holerite, setHolerite] = useState(null);
  const [pagar, setPagar] = useState(null);
  if (!d) return <p>Carregando…</p>;
  const { folha, itens, eventos } = d;
  const aberta = folha.situacao === 'aberta';
  const tot = (k) => itens.reduce((s, i) => s + i[k], 0);
  return (
    <Cartao titulo={`Folha de ${mesBR(folha.competencia)} · ${aberta ? 'aberta' : 'fechada'}`} acoes={aberta ? <>
      <button onClick={() => acao(`/folhas/${id}/calcular`, { method: 'POST' }, 'Folha calculada.')}>Calcular</button>
      <button className="primario" onClick={() => confirmar('Fechar a folha trava os valores calculados. Continuar?') && acao(`/folhas/${id}/fechar`, { method: 'POST' }, 'Folha fechada.')}>Fechar folha</button></>
      : <button onClick={() => confirmar('Reabrir a folha permite alterações e fica registrado na auditoria. Continuar?') && acao(`/folhas/${id}/reabrir`, { method: 'POST' }, 'Folha reaberta.')}>Reabrir folha (gestor)</button>}>
      <p className="dica">CLT: INSS e IRRF conforme as tabelas de Configurações (confira com o contador). Diaristas: diária × dias trabalhados, sem encargos de CLT. Comissões só entram depois de aprovadas pelo gestor.</p>
      <Tabela vazio="Cadastre funcionários ativos para montar a folha." linhas={itens} colunas={[
        { t: 'Funcionário', f: (i) => <>{i.nome} <Selo tipo={i.vinculo === 'CLT' ? 'ok' : 'aviso'}>{i.vinculo}</Selo></> },
        { t: 'Dias', n: true, f: (i) => i.vinculo === 'diarista' ? (aberta ? <input className="mini" type="number" min="0" max="31" defaultValue={i.dias_trabalhados} onBlur={(e) => Number(e.target.value) !== i.dias_trabalhados && acao(`/folhas/${id}/dias`, { method: 'PUT', body: { funcionario_id: i.funcionario_id, dias: Number(e.target.value) } })} /> : i.dias_trabalhados) : '—' },
        { t: 'Base', n: true, f: (i) => reais(i.base) }, { t: 'Proventos', n: true, f: (i) => reais(i.proventos) }, { t: 'Descontos', n: true, f: (i) => reais(i.descontos) },
        { t: 'INSS', n: true, f: (i) => reais(i.inss) }, { t: 'IRRF', n: true, f: (i) => reais(i.irrf) }, { t: 'Líquido', n: true, f: (i) => <b>{reais(i.liquido)}</b> },
        { t: 'Encargos (info)', n: true, f: (i) => i.vinculo === 'CLT' ? <small title={`FGTS ${reais(i.fgts)} · 13º ${reais(i.prov_13)} · férias+1/3 ${reais(i.prov_ferias)}`}>FGTS {reais(i.fgts)}</small> : '—' },
        { t: '', f: (i) => <>
          {aberta && <button className="link" onClick={() => setEvento(i)}>Lançar evento</button>}
          {i.bruto > 0 && <button className="link" onClick={() => setHolerite(i)}>Holerite</button>}
          {!aberta && (i.pago_em ? <Selo tipo="ok">pago {dataBR(i.pago_em)}</Selo> : <button className="link" onClick={() => setPagar(i)}>Registrar pagamento</button>)}</> },
      ]} rodape={<tr><th colSpan={2}>Totais</th><th className="n">{reais(tot('base'))}</th><th className="n">{reais(tot('proventos'))}</th><th className="n">{reais(tot('descontos'))}</th><th className="n">{reais(tot('inss'))}</th><th className="n">{reais(tot('irrf'))}</th><th className="n">{reais(tot('liquido'))}</th><th className="n">{reais(tot('fgts'))}</th><th /></tr>} />
      {eventos.length > 0 && <>
        <h4>Eventos lançados</h4>
        <Tabela linhas={eventos} colunas={[
          { t: 'Funcionário', f: (e) => itens.find((i) => i.funcionario_id === e.funcionario_id)?.nome }, { t: 'Evento', f: (e) => <>{e.descricao} {e.comissao ? <Selo tipo={e.aprovado ? 'ok' : 'aviso'}>{e.aprovado ? 'comissão aprovada' : 'comissão aguardando aprovação'}</Selo> : null}</> },
          { t: 'Tipo', f: (e) => e.tipo }, { t: 'Valor', n: true, f: (e) => reais(e.valor) },
          { t: '', f: (e) => aberta && <>{e.comissao ? <button className="link" onClick={() => acao(`/eventos/${e.id}/aprovar`, { method: 'POST', body: { aprovado: !e.aprovado } }, e.aprovado ? 'Aprovação revogada.' : 'Comissão aprovada.')}>{e.aprovado ? 'Revogar' : 'Aprovar'}</button> : null}
            <button className="link" onClick={() => acao(`/eventos/${e.id}`, { method: 'DELETE' }, 'Evento removido.')}>Remover</button></> }]} />
        <p className="dica">Depois de lançar ou aprovar eventos, clique em Calcular para atualizar os valores.</p></>}
      {evento && <Modal titulo={`Evento para ${evento.nome}`} fechar={() => setEvento(null)}>
        <Formulario rotulo="Lançar" inicial={{ tipo: 'provento' }} campos={[
          { k: 'tipo', rotulo: 'Tipo', tipo: 'select', req: true, opcoes: [{ v: 'provento', t: 'Provento (hora extra, bônus, 13º, férias…)' }, { v: 'desconto', t: 'Desconto (adiantamento, vale, falta…)' }] },
          { k: 'descricao', rotulo: 'Descrição', req: true }, { k: 'valor', rotulo: 'Valor', tipo: 'moeda', req: true },
          { k: 'comissao', rotulo: 'É comissão (só entra na folha depois de aprovada pelo gestor)', tipo: 'checkbox', largura: '1 1 100%', se: (v) => v.tipo === 'provento' }]}
          enviar={async (v) => { if (await acao(`/folhas/${id}/eventos`, { method: 'POST', body: { ...v, funcionario_id: evento.funcionario_id } }, 'Evento lançado. Clique em Calcular.')) setEvento(null); }} /></Modal>}
      {pagar && <Modal titulo={`Pagamento: ${pagar.nome}`} fechar={() => setPagar(null)}>
        <p className="dica">Líquido: {reais(pagar.liquido)}</p>
        <Formulario rotulo="Registrar pagamento" inicial={{ data: hojeISO() }} campos={[{ k: 'forma_id', rotulo: 'Forma de pagamento', tipo: 'select', req: true, num: true, opcoes: formas.map((f) => ({ v: f.id, t: f.nome })) }, { k: 'data', rotulo: 'Data', tipo: 'date' }]}
          enviar={async (v) => { if (await acao(`/folhas/${id}/itens/${pagar.id}/pagar`, { method: 'POST', body: v }, 'Pagamento registrado.')) setPagar(null); }} /></Modal>}
      {holerite && <Holerite item={holerite} folha={folha} loja={d.loja} eventos={eventos.filter((e) => e.funcionario_id === holerite.funcionario_id && (!e.comissao || e.aprovado))} fechar={() => setHolerite(null)} />}
    </Cartao>
  );
}
