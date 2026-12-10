import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, Modal } from '../../componentes';
import { useDados, useAcao } from '../../hooks/useDados.js';
import { reais, dataBR, hojeISO } from '../../utilitarios/formatacao.js';
import { confirmar } from '../../utilitarios/dialogos.js';
import { FiltrosDeContas } from './FiltrosDeContas.jsx';
import { SELOS_DE_SITUACAO, filtrar } from './situacoes.js';

export default function ContasReceber() {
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
      <Cartao titulo="Vendas a prazo (a receber)" acoes={<FiltrosDeContas f={f} setF={setF} />}>
        <Tabela vazio="Nenhuma venda a prazo encontrada." linhas={filtrar(lista, f, ['cliente', 'descricao'])} colunas={[
          { t: 'Vencimento', f: (c) => dataBR(c.vencimento) }, { t: 'Cliente', f: (c) => c.cliente }, { t: 'Descrição', f: (c) => c.descricao },
          { t: 'Valor', n: true, f: (c) => reais(c.valor) }, { t: 'Recebido', n: true, f: (c) => reais(c.pago) },
          { t: 'Saldo atualizado', n: true, f: (c) => c.situacao === 'quitada' ? '—' : reais(c.saldo_atualizado) },
          { t: 'Situação', f: (c) => <Selo tipo={SELOS_DE_SITUACAO[c.situacao][0]}>{SELOS_DE_SITUACAO[c.situacao][1]}</Selo> },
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
