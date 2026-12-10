import { Modal } from '../../componentes';
import { reais, mesBR } from '../../utilitarios/formatacao.js';

export function Holerite({ item, folha, loja, eventos, fechar }) {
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
