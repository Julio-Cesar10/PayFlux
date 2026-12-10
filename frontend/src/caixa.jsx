import { useState } from 'react';
import { Cartao, Tabela, Selo, Formulario, useAviso, confirmar } from './ui.jsx';
import { useDados, useAcao } from './hooks.js';
import { reais, horaBR } from './util.js';

const ROTULO = { entrada: 'Entrada', saida: 'Saída', sangria: 'Sangria', suprimento: 'Suprimento', estorno: 'Estorno' };

export default function Caixa() {
  const [c, carregar] = useDados('/caixa/atual');
  const [cfg] = useDados('/config');
  const [hist, recHist] = useDados('/caixas');
  const acao = useAcao(async () => { await carregar(); await recHist(); });
  const aviso = useAviso();
  const [tipo, setTipo] = useState('entrada');
  const [fechando, setFechando] = useState(false);
  if (!c || !cfg) return <p>Carregando…</p>;
  const formas = cfg.formas.filter((f) => f.ativo).map((f) => ({ v: f.id, t: f.nome }));
  const cats = (t) => cfg.categorias.filter((x) => x.ativo && x.tipo === t).map((x) => ({ v: x.id, t: x.nome }));

  if (!c.caixa) return (
    <>
      <Cartao titulo="Abrir caixa">
        <p className="dica">Informe o fundo de troco (dinheiro que já está na gaveta). Pode ser zero.</p>
        <Formulario rotulo="Abrir caixa" campos={[{ k: 'valor_inicial', rotulo: 'Fundo de troco', tipo: 'moeda', req: true }]}
          enviar={async (v) => { await acao('/caixa/abrir', { method: 'POST', body: v }, 'Caixa aberto.'); }} />
      </Cartao>
      <Cartao titulo="Caixas anteriores"><Historico lista={hist} /></Cartao>
    </>
  );

  const campos = tipo === 'sangria' || tipo === 'suprimento'
    ? [{ k: 'valor', rotulo: 'Valor', tipo: 'moeda', req: true }, { k: 'motivo', rotulo: 'Motivo', req: true, largura: '2 1 280px' }]
    : [{ k: 'valor', rotulo: 'Valor', tipo: 'moeda', req: true }, { k: 'forma_id', rotulo: 'Forma de pagamento', tipo: 'select', opcoes: formas, req: true, num: true },
      ...(tipo === 'entrada' ? [{ k: 'natureza', rotulo: 'Natureza', tipo: 'select', opcoes: [{ v: 'venda', t: 'Venda' }, { v: 'outro', t: 'Outro recebimento' }], req: true }] : []),
      { k: 'categoria_id', rotulo: 'Categoria', tipo: 'select', opcoes: cats(tipo === 'entrada' ? 'receita' : 'despesa'), num: true }, { k: 'descricao', rotulo: 'Descrição', largura: '2 1 240px' }];

  return (
    <>
      <div className="grade">
        <div className="indicador"><span>Fundo de troco</span><b>{reais(c.caixa.valor_inicial)}</b><small>aberto em {horaBR(c.caixa.aberto_em)}</small></div>
        <div className="indicador"><span>Entradas</span><b className="pos">{reais(c.entradas)}</b></div>
        <div className="indicador"><span>Saídas</span><b className="neg">{reais(c.saidas)}</b></div>
        <div className="indicador"><span>Dinheiro esperado na gaveta</span><b>{reais(c.esperadoDinheiro)}</b></div>
      </div>
      <Cartao titulo="Novo lançamento" acoes={<div className="abas">{['entrada', 'saida', 'sangria', 'suprimento'].map((t) => <button key={t} className={tipo === t ? 'ativa' : ''} onClick={() => setTipo(t)}>{ROTULO[t]}</button>)}</div>}>
        <Formulario key={tipo} campos={campos} limpar rotulo={`Lançar ${ROTULO[tipo].toLowerCase()}`}
          inicial={{ natureza: 'venda' }} enviar={async (v) => { await acao('/caixa/lancamentos', { method: 'POST', body: { ...v, tipo } }, 'Lançamento registrado.'); }} />
      </Cartao>
      <Cartao titulo="Por forma de pagamento">
        <Tabela colunas={[{ t: 'Forma', f: (r) => r[0] }, { t: 'Saldo no caixa', n: true, f: (r) => reais(r[1]) }]} linhas={Object.entries(c.porForma).map(([k, v]) => [k, v])} vazio="Nenhum lançamento ainda." />
      </Cartao>
      <Cartao titulo="Lançamentos do caixa">
        <Tabela vazio="Nenhum lançamento ainda." linhas={c.lancamentos} colunas={[
          { t: 'Hora', f: (l) => l.criado_em.slice(11, 16) }, { t: 'Tipo', f: (l) => <>{ROTULO[l.tipo]} {l.natureza === 'venda' && <Selo tipo="ok">venda</Selo>}</> },
          { t: 'Forma', f: (l) => l.forma ?? '—' }, { t: 'Descrição', f: (l) => <span className={l.estornado ? 'riscado' : ''}>{l.descricao || l.motivo || l.categoria || ''}</span> },
          { t: 'Valor', n: true, f: (l) => <span className={l.estornado ? 'riscado' : ['saida', 'sangria'].includes(l.tipo) ? 'neg' : ''}>{reais(l.valor)}</span> },
          { t: '', f: (l) => l.estornado ? <Selo tipo="aviso">estornado</Selo> : l.tipo !== 'estorno' && <button className="link" onClick={async () => {
            const m = window.prompt('Motivo do estorno:'); if (m) acao(`/caixa/lancamentos/${l.id}/estornar`, { method: 'POST', body: { motivo: m } }, 'Lançamento estornado.'); }}>Estornar</button> },
        ]} />
      </Cartao>
      <Cartao titulo="Fechar caixa">
        {fechando ? (
          <Formulario rotulo="Confirmar fechamento" campos={[{ k: 'valor_contado', rotulo: `Dinheiro contado (esperado: ${reais(c.esperadoDinheiro)})`, tipo: 'moeda', req: true }, { k: 'justificativa', rotulo: 'Justificativa (obrigatória se houver diferença)', largura: '2 1 300px' }]}
            extra={<button type="button" onClick={() => setFechando(false)}>Cancelar</button>}
            enviar={async (v) => { const r = await acao('/caixa/fechar', { method: 'POST', body: v }); if (r) { setFechando(false); aviso(r.diferenca === 0 ? 'Caixa fechado sem diferença. Lembre-se de fazer o backup em Configurações.' : `Caixa fechado com diferença de ${reais(r.diferenca)}. Lembre-se de fazer o backup.`); } }} />
        ) : <button className="primario" onClick={() => setFechando(true)}>Fechar caixa</button>}
      </Cartao>
    </>
  );
}

function Historico({ lista }) {
  return <Tabela vazio="Nenhum caixa registrado." linhas={lista ?? []} colunas={[
    { t: 'Aberto em', f: (x) => horaBR(x.aberto_em) }, { t: 'Fechado em', f: (x) => horaBR(x.fechado_em) || '—' }, { t: 'Esperado', n: true, f: (x) => x.fechado_em ? reais(x.esperado_dinheiro) : '' },
    { t: 'Contado', n: true, f: (x) => x.fechado_em ? reais(x.valor_contado) : '' }, { t: 'Diferença', n: true, f: (x) => x.fechado_em ? <span className={x.diferenca < 0 ? 'neg' : ''}>{reais(x.diferenca)}</span> : '' }, { t: 'Justificativa', f: (x) => x.justificativa ?? '' }]} />;
}
