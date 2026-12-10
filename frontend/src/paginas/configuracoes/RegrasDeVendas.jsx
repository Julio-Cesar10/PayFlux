import { useState } from 'react';
import { Cartao, Formulario } from '../../componentes';

const ROTULOS = {
  loja: 'Nome da loja', prazo_maximo_dias: 'Prazo máximo das vendas a prazo (dias)', juros_mes_pct: 'Juros por atraso (% ao mês)', multa_pct: 'Multa por atraso (%)',
};
const INTERNAS = ['irrf_deducao_dependente', 'fgts_pct']; // editadas em "Encargos da folha"

// Remove vazios: o servidor valida cada regra conhecida e aceita só nomes simples (letras minúsculas, números e _).
const semVazios = (regras) => Object.fromEntries(Object.entries(regras).filter(([, v]) => v !== null && v !== ''));

export default function RegrasDeVendas({ valores, aoSalvar }) {
  const [nova, setNova] = useState({ chave: '', valor: '' });
  const extras = Object.keys(valores).filter((k) => !ROTULOS[k] && !INTERNAS.includes(k));
  const campos = [...Object.keys(ROTULOS).map((k) => ({ k, rotulo: ROTULOS[k], req: true })), ...extras.map((k) => ({ k, rotulo: k.replace(/_/g, ' ') }))];
  return (
    <Cartao titulo="Regras de vendas e dados da loja">
      <p className="dica">As regras de vendas são do gestor: altere quando quiser. As mudanças valem para as vendas feitas a partir daí e ficam registradas na auditoria. Prazo máximo, juros e multa são aplicados pelo sistema nas vendas a prazo; as demais regras que você criar ficam registradas para consulta.</p>
      <Formulario key={JSON.stringify(valores)} rotulo="Salvar regras" inicial={valores} campos={campos} enviar={(v) => aoSalvar(semVazios(v), 'Regras salvas.')} />
      <h4>Nova regra</h4>
      <div className="form">
        <label><span>Nome (sem espaços, ex.: desconto_max_pct)</span><input value={nova.chave} maxLength={40} onChange={(e) => setNova({ ...nova, chave: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} /></label>
        <label><span>Valor</span><input value={nova.valor} maxLength={100} onChange={(e) => setNova({ ...nova, valor: e.target.value })} /></label>
        <div className="botoes"><button onClick={async () => { if (nova.chave && nova.valor) { await aoSalvar({ [nova.chave]: nova.valor }, 'Regra adicionada.'); setNova({ chave: '', valor: '' }); } }}>Adicionar regra</button></div>
      </div>
    </Cartao>
  );
}
