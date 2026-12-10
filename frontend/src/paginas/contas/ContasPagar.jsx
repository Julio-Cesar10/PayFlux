import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, Modal } from '../../componentes';
import { useDados, useAcao } from '../../hooks/useDados.js';
import { reais, dataBR, hojeISO } from '../../utilitarios/formatacao.js';
import { confirmar } from '../../utilitarios/dialogos.js';
import { FiltrosDeContas } from './FiltrosDeContas.jsx';
import { SELOS_DE_SITUACAO, filtrar } from './situacoes.js';

export default function ContasPagar() {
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
      <Cartao titulo="Contas a pagar" acoes={<FiltrosDeContas f={f} setF={setF} />}>
        <Tabela vazio="Nenhuma conta encontrada." linhas={filtrar(lista, f, ['credor', 'descricao', 'categoria'])} colunas={[
          { t: 'Vencimento', f: (c) => dataBR(c.vencimento) }, { t: 'Credor', f: (c) => c.credor ?? '' }, { t: 'Descrição', f: (c) => <>{c.descricao} {c.recorrente ? <Selo tipo="ok">mensal</Selo> : null}</> }, { t: 'Categoria', f: (c) => c.categoria ?? '' },
          { t: 'Valor', n: true, f: (c) => reais(c.valor) }, { t: 'Pago', n: true, f: (c) => reais(c.pago) }, { t: 'Situação', f: (c) => <Selo tipo={SELOS_DE_SITUACAO[c.situacao][0]}>{SELOS_DE_SITUACAO[c.situacao][1]}</Selo> },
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
