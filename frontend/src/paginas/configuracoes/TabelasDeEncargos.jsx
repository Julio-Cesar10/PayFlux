import { useState } from 'react';
import { Cartao } from '../../componentes';
import { centavos, paraInput } from '../../utilitarios/formatacao.js';

const SEM_LIMITE = 99999999999;
const TABELAS = [['inss', 'INSS (progressivo, faixas acumuladas)'], ['irrf', 'IRRF (alíquota − dedução)']];

function Celula({ faixa, campo, aoMudar }) {
  const valor = faixa[campo];
  const semLimite = campo === 'faixa_ate' && valor >= SEM_LIMITE;
  const texto = campo === 'aliquota' || typeof valor === 'string' ? valor : semLimite ? 'sem limite' : paraInput(valor);
  return <input className="mini larga" value={texto} disabled={semLimite} onChange={(e) => aoMudar(e.target.value)} />;
}

export default function TabelasDeEncargos({ encargos, fgts, deducaoDependente, aoSalvarEncargos, aoSalvarRegras }) {
  const [tabelas, setTabelas] = useState(null);
  const atuais = tabelas ?? { inss: encargos.inss.map((f) => ({ ...f })), irrf: encargos.irrf.map((f) => ({ ...f })) };
  const mudar = (tabela, indice, campo, valor) => setTabelas({ ...atuais, [tabela]: atuais[tabela].map((f, i) => (i === indice ? { ...f, [campo]: valor } : f)) });
  const converter = (faixas) => faixas.map((f) => ({
    faixa_ate: typeof f.faixa_ate === 'string' ? centavos(f.faixa_ate) : f.faixa_ate,
    aliquota: Number(String(f.aliquota).replace(',', '.')),
    deducao: typeof f.deducao === 'string' ? centavos(f.deducao) : f.deducao,
  }));
  const salvar = async () => { if (await aoSalvarEncargos({ inss: converter(atuais.inss), irrf: converter(atuais.irrf) })) setTabelas(null); };

  return (
    <Cartao titulo="Encargos da folha CLT" acoes={<button className="primario" onClick={salvar}>Salvar tabelas</button>}>
      <p className="dica"><b>Atenção:</b> os valores iniciais são exemplos (tabelas de 2025). Confira e atualize com o contador antes de usar a folha. Valores em reais; alíquotas em %.</p>
      <div className="duas">
        {TABELAS.map(([tabela, titulo]) => (
          <div key={tabela}>
            <h4>{titulo}</h4>
            <table>
              <thead><tr><th>Até (R$)</th><th>Alíquota %</th>{tabela === 'irrf' && <th>Dedução (R$)</th>}</tr></thead>
              <tbody>{atuais[tabela].map((faixa, i) => (
                <tr key={i}>
                  <td><Celula faixa={faixa} campo="faixa_ate" aoMudar={(v) => mudar(tabela, i, 'faixa_ate', v)} /></td>
                  <td><Celula faixa={faixa} campo="aliquota" aoMudar={(v) => mudar(tabela, i, 'aliquota', v)} /></td>
                  {tabela === 'irrf' && <td><Celula faixa={faixa} campo="deducao" aoMudar={(v) => mudar(tabela, i, 'deducao', v)} /></td>}
                </tr>))}</tbody>
            </table>
          </div>
        ))}
      </div>
      <div className="form" style={{ marginTop: 12 }}>
        <label><span>FGTS (%)</span><input defaultValue={fgts} onBlur={(e) => e.target.value !== fgts && aoSalvarRegras({ fgts_pct: e.target.value }, 'FGTS atualizado.')} /></label>
        <label><span>Dedução por dependente no IRRF (R$)</span>
          <input defaultValue={paraInput(Number(deducaoDependente))} onBlur={(e) => { const v = centavos(e.target.value); if (v != null && String(v) !== deducaoDependente) aoSalvarRegras({ irrf_deducao_dependente: String(v) }, 'Dedução atualizada.'); }} /></label>
      </div>
    </Cartao>
  );
}
