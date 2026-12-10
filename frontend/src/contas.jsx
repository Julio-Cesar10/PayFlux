import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, Modal, useAviso, confirmar } from './ui.jsx';
import { useDados, useAcao } from './hooks.js';
import { reais, dataBR, hojeISO } from './util.js';

const SEL = { quitada: ['ok', 'Quitada'], atraso: ['neg', 'Em atraso'], pendente: ['aviso', 'Pendente'] };
function Filtros({ f, setF }) {
  return (
    <div className="filtros">
      <input placeholder="Buscar…" value={f.busca} onChange={(e) => setF({ ...f, busca: e.target.value })} />
      <select value={f.sit} onChange={(e) => setF({ ...f, sit: e.target.value })}><option value="">Todas</option><option value="pendente">Pendentes</option><option value="atraso">Em atraso</option><option value="quitada">Quitadas</option></select>
    </div>
  );
}
const filtrar = (l, f, campos) => l.filter((c) => (!f.sit || c.situacao === f.sit) && (!f.busca || campos.some((k) => String(c[k] ?? '').toLowerCase().includes(f.busca.toLowerCase()))));

export function ContasPagar() {
  const [lista, carregar] = useDados('/contas-pagar');
  const [cfg] = useDados('/config');
  const acao = useAcao(carregar);
  const [f, setF] = useState({ busca: '', sit: '' });
  const [pagando, setPagando] = useState(null);
  if (!lista || !cfg) return <p>Carregando…</p>;
  const formas = cfg.formas.filter((x) => x.ativo).map((x) => ({ v: x.id, t: x.nome }));
  const cats = cfg.categorias.filter((x) => x.ativo && x.tipo === 'despesa').map((x) => ({ v: x.id, t: x.nome }));
  return (
    <>
      <Cartao titulo="Nova conta a pagar">
        <Formulario limpar rotulo="Cadastrar conta" campos={[
          { k: 'credor', rotulo: 'Fornecedor / credor' }, { k: 'descricao', rotulo: 'Descrição', req: true }, { k: 'categoria_id', rotulo: 'Categoria', tipo: 'select', opcoes: cats, num: true },
          { k: 'valor', rotulo: 'Valor', tipo: 'moeda', req: true }, { k: 'vencimento', rotulo: 'Vencimento', tipo: 'date', req: true }, { k: 'recorrente', rotulo: 'Repetir todo mês', tipo: 'checkbox' }]}
          enviar={async (v) => { await acao('/contas-pagar', { method: 'POST', body: v }, 'Conta cadastrada.'); }} />
      </Cartao>
      <Cartao titulo="Contas a pagar" acoes={<Filtros f={f} setF={setF} />}>
        <Tabela vazio="Nenhuma conta encontrada." linhas={filtrar(lista, f, ['credor', 'descricao', 'categoria'])} colunas={[
          { t: 'Vencimento', f: (c) => dataBR(c.vencimento) }, { t: 'Credor', f: (c) => c.credor ?? '' }, { t: 'Descrição', f: (c) => <>{c.descricao} {c.recorrente ? <Selo tipo="ok">mensal</Selo> : null}</> }, { t: 'Categoria', f: (c) => c.categoria ?? '' },
          { t: 'Valor', n: true, f: (c) => reais(c.valor) }, { t: 'Pago', n: true, f: (c) => reais(c.pago) }, { t: 'Situação', f: (c) => <Selo tipo={SEL[c.situacao][0]}>{SEL[c.situacao][1]}</Selo> },
          { t: '', f: (c) => <>{c.situacao !== 'quitada' && <button className="link" onClick={() => setPagando(c)}>Dar baixa</button>}
            {c.pago === 0 && <button className="link" onClick={() => confirmar('Excluir esta conta?') && acao(`/contas-pagar/${c.id}`, { method: 'DELETE' }, 'Conta excluída.')}>Excluir</button>}</> }]} />
      </Cartao>
      {pagando && (
        <Modal titulo={`Baixa: ${pagando.descricao}`} fechar={() => setPagando(null)}>
          <p className="dica">Saldo em aberto: <b>{reais(pagando.valor - pagando.pago)}</b>. Para pagamento parcial, informe um valor menor.</p>
          <Formulario rotulo="Registrar pagamento" inicial={{ valor: pagando.valor - pagando.pago, data: hojeISO() }} campos={[
            { k: 'valor', rotulo: 'Valor pago', tipo: 'moeda', req: true }, { k: 'data', rotulo: 'Data', tipo: 'date' }, { k: 'forma_id', rotulo: 'Forma de pagamento', tipo: 'select', opcoes: formas, req: true, num: true },
            { k: 'pelo_caixa', rotulo: 'Pago com o dinheiro/valores do caixa aberto (gera saída no caixa)', tipo: 'checkbox', largura: '1 1 100%' }]}
            enviar={async (v) => { if (await acao(`/contas-pagar/${pagando.id}/pagar`, { method: 'POST', body: v }, 'Pagamento registrado.')) setPagando(null); }} />
        </Modal>
      )}
    </>
  );
}

export function ContasReceber() {
  const [lista, carregar] = useDados('/contas-receber');
  const [cfg] = useDados('/config');
  const acao = useAcao(carregar);
  const [f, setF] = useState({ busca: '', sit: '' });
  const [rec, setRec] = useState(null);
  if (!lista || !cfg) return <p>Carregando…</p>;
  const formas = cfg.formas.filter((x) => x.ativo).map((x) => ({ v: x.id, t: x.nome }));
  const regra = (k) => cfg.config.find((c) => c.chave === k)?.valor;
  return (
    <>
      <Cartao titulo="Nova venda a prazo">
        <p className="dica">Regras atuais (editáveis em Configurações): prazo máximo de {regra('prazo_maximo_dias')} dias · juros de {regra('juros_mes_pct')}% ao mês · multa de {regra('multa_pct')}% após o vencimento.</p>
        <Formulario limpar rotulo="Registrar venda a prazo" inicial={{ data_venda: hojeISO() }} campos={[
          { k: 'cliente', rotulo: 'Cliente', req: true }, { k: 'descricao', rotulo: 'Descrição', req: true }, { k: 'valor', rotulo: 'Valor', tipo: 'moeda', req: true },
          { k: 'data_venda', rotulo: 'Data da venda', tipo: 'date' }, { k: 'vencimento', rotulo: 'Vencimento', tipo: 'date', req: true }, { k: 'forma_prevista_id', rotulo: 'Forma prevista', tipo: 'select', opcoes: formas, num: true }]}
          enviar={async (v) => { await acao('/contas-receber', { method: 'POST', body: v }, 'Venda a prazo registrada.'); }} />
      </Cartao>
      <Cartao titulo="Vendas a prazo (a receber)" acoes={<Filtros f={f} setF={setF} />}>
        <Tabela vazio="Nenhuma venda a prazo encontrada." linhas={filtrar(lista, f, ['cliente', 'descricao'])} colunas={[
          { t: 'Vencimento', f: (c) => dataBR(c.vencimento) }, { t: 'Cliente', f: (c) => c.cliente }, { t: 'Descrição', f: (c) => c.descricao },
          { t: 'Valor', n: true, f: (c) => reais(c.valor) }, { t: 'Recebido', n: true, f: (c) => reais(c.pago) },
          { t: 'Saldo atualizado', n: true, f: (c) => c.situacao === 'quitada' ? '—' : reais(c.saldo_atualizado) },
          { t: 'Situação', f: (c) => <Selo tipo={SEL[c.situacao][0]}>{SEL[c.situacao][1]}</Selo> },
          { t: '', f: (c) => <>{c.situacao !== 'quitada' && <button className="link" onClick={() => setRec(c)}>Receber</button>}
            {c.pago === 0 && <button className="link" onClick={() => confirmar('Excluir esta venda a prazo?') && acao(`/contas-receber/${c.id}`, { method: 'DELETE' }, 'Venda excluída.')}>Excluir</button>}</> }]} />
      </Cartao>
      {rec && (
        <Modal titulo={`Recebimento: ${rec.cliente}`} fechar={() => setRec(null)}>
          <p className="dica">Saldo em aberto: {reais(rec.valor - rec.pago)}{rec.saldo_atualizado > rec.valor - rec.pago ? <> · com multa e juros pelas regras de vendas: <b>{reais(rec.saldo_atualizado)}</b></> : null}. O valor recebido entra no caixa aberto.</p>
          <Formulario rotulo="Registrar recebimento" inicial={{ valor: rec.saldo_atualizado }} campos={[
            { k: 'valor', rotulo: 'Valor recebido', tipo: 'moeda', req: true }, { k: 'forma_id', rotulo: 'Forma de recebimento', tipo: 'select', opcoes: formas, req: true, num: true }]}
            enviar={async (v) => { if (await acao(`/contas-receber/${rec.id}/receber`, { method: 'POST', body: v }, 'Recebimento registrado.')) setRec(null); }} />
        </Modal>
      )}
    </>
  );
}
