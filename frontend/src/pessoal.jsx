import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, Modal, useAviso, confirmar } from './ui.jsx';
import { useDados, useAcao } from './hooks.js';
import { api, reais, dataBR, mesISO, mesBR, hojeISO } from './util.js';

export function Funcionarios() {
  const [lista, carregar] = useDados('/funcionarios');
  const acao = useAcao(carregar);
  const [ed, setEd] = useState(null);
  if (!lista) return <p>Carregando…</p>;
  const campos = [
    { k: 'nome', rotulo: 'Nome', req: true }, { k: 'cpf', rotulo: 'CPF', req: true }, { k: 'cargo', rotulo: 'Cargo', req: true },
    { k: 'vinculo', rotulo: 'Vínculo', tipo: 'select', req: true, opcoes: [{ v: 'CLT', t: 'CLT' }, { v: 'diarista', t: 'Diarista' }] },
    { k: 'admissao', rotulo: 'Admissão', tipo: 'date', req: true },
    { k: 'salario_base', rotulo: 'Salário base', tipo: 'moeda', req: true, se: (v) => v.vinculo === 'CLT' },
    { k: 'valor_diaria', rotulo: 'Valor da diária', tipo: 'moeda', req: true, se: (v) => v.vinculo === 'diarista' },
    { k: 'dependentes', rotulo: 'Dependentes (IRRF)', tipo: 'number', min: 0, se: (v) => v.vinculo === 'CLT' }, { k: 'chave_pix', rotulo: 'Chave PIX' },
    ...(ed?.id ? [{ k: 'ativo', rotulo: 'Ativo', tipo: 'checkbox' }] : []),
  ];
  return (
    <>
      <Cartao titulo={ed?.id ? `Editar: ${ed.nome}` : 'Novo funcionário'} acoes={ed && <button onClick={() => setEd(null)}>Cancelar edição</button>}>
        <Formulario key={ed?.id ?? 'novo'} campos={campos} inicial={ed ? { ...ed, ativo: !!ed.ativo } : { dependentes: 0 }} limpar={!ed} rotulo={ed ? 'Salvar alterações' : 'Cadastrar'}
          enviar={async (v) => { const body = { ...v, ativo: ed ? (v.ativo ? 1 : 0) : 1 }; const r = ed ? await acao(`/funcionarios/${ed.id}`, { method: 'PUT', body }, 'Funcionário atualizado.') : await acao('/funcionarios', { method: 'POST', body }, 'Funcionário cadastrado.'); if (r && ed) setEd(null); }} />
      </Cartao>
      <Cartao titulo="Funcionários">
        <Tabela vazio="Nenhum funcionário cadastrado." linhas={lista} colunas={[
          { t: 'Nome', f: (f) => f.nome }, { t: 'Cargo', f: (f) => f.cargo }, { t: 'Vínculo', f: (f) => <Selo tipo={f.vinculo === 'CLT' ? 'ok' : 'aviso'}>{f.vinculo}</Selo> },
          { t: 'Admissão', f: (f) => dataBR(f.admissao) }, { t: 'Salário / diária', n: true, f: (f) => reais(f.vinculo === 'CLT' ? f.salario_base : f.valor_diaria) },
          { t: 'Situação', f: (f) => f.ativo ? 'Ativo' : <Selo tipo="neg">Desligado</Selo> }, { t: '', f: (f) => <button className="link" onClick={() => { setEd(f); window.scrollTo(0, 0); }}>Editar</button> }]} />
      </Cartao>
    </>
  );
}

export function Folha() {
  const [comp, setComp] = useState(mesISO());
  const [lista, recLista] = useDados('/folhas');
  const [formas] = useDados('/config');
  const [id, setId] = useState(null);
  const aviso = useAviso();
  const abrir = async () => { try { const r = await api('/folhas', { method: 'POST', body: { competencia: comp } }); setId(r.id); recLista(); } catch (e) { aviso(e.message, true); } };
  return (
    <>
      <Cartao titulo="Folha de pagamento">
        <div className="form">
          <label style={{ flex: '0 1 200px' }}><span>Competência</span><input type="month" value={comp} onChange={(e) => e.target.value && setComp(e.target.value)} /></label>
          <div className="botoes"><button className="primario" onClick={abrir}>Abrir folha de {mesBR(comp)}</button></div>
        </div>
        <Tabela vazio="Nenhuma folha criada." linhas={lista ?? []} colunas={[{ t: 'Competência', f: (f) => mesBR(f.competencia) }, { t: 'Situação', f: (f) => <Selo tipo={f.situacao === 'fechada' ? 'ok' : 'aviso'}>{f.situacao}</Selo> }, { t: '', f: (f) => <button className="link" onClick={() => setId(f.id)}>Abrir</button> }]} />
      </Cartao>
      {id && <DetalheFolha key={id} id={id} formas={formas?.formas.filter((f) => f.ativo) ?? []} aoMudar={recLista} />}
    </>
  );
}
function DetalheFolha({ id, formas, aoMudar }) {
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

function Holerite({ item, folha, loja, eventos, fechar }) {
  const linhas = [['Salário base / diárias', item.vinculo === 'diarista' ? `${reais(item.base)} (${item.dias_trabalhados} dias)` : reais(item.base), ''],
    ...eventos.filter((e) => e.tipo === 'provento').map((e) => [e.descricao, reais(e.valor), '']),
    ...(item.inss ? [['INSS', '', reais(item.inss)]] : []), ...(item.irrf ? [['IRRF', '', reais(item.irrf)]] : []),
    ...eventos.filter((e) => e.tipo === 'desconto').map((e) => [e.descricao, '', reais(e.valor)])];
  return (
    <Modal titulo="Holerite" fechar={fechar}>
      <div id="holerite">
        <h2>{loja}</h2><p>Recibo de pagamento · competência {mesBR(folha.competencia)}</p>
        <p><b>{item.nome}</b> · {item.cargo} · {item.vinculo}</p>
        <table><thead><tr><th>Descrição</th><th className="n">Proventos</th><th className="n">Descontos</th></tr></thead>
          <tbody>{linhas.map((l, i) => <tr key={i}><td>{l[0]}</td><td className="n">{l[1]}</td><td className="n">{l[2]}</td></tr>)}</tbody>
          <tfoot><tr><th>Bruto {reais(item.bruto)}</th><th colSpan={2} className="n">Líquido a receber: {reais(item.liquido)}</th></tr></tfoot></table>
        {item.vinculo === 'CLT' && <p className="dica">Base FGTS: {reais(item.bruto)} · FGTS do mês: {reais(item.fgts)}</p>}
        <p className="assinatura">______________________________<br />Assinatura do funcionário</p>
      </div>
      <div className="botoes"><button className="primario" onClick={() => window.print()}>Imprimir / salvar em PDF</button></div>
    </Modal>
  );
}
