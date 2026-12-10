// Regras puras de cálculo da folha (valores em centavos). Sem acesso a banco.
export function calcularInss(bruto, faixas) {
  let anterior = 0, total = 0;
  for (const faixa of faixas) {
    const parte = Math.min(bruto, faixa.faixa_ate) - anterior;
    if (parte > 0) total += (parte * faixa.aliquota) / 100;
    anterior = faixa.faixa_ate;
    if (bruto <= faixa.faixa_ate) break;
  }
  return Math.round(total);
}

export function calcularIrrf(base, faixas) {
  if (base <= 0) return 0;
  const faixa = faixas.find((f) => base <= f.faixa_ate) ?? faixas[faixas.length - 1];
  return faixa ? Math.max(0, Math.round((base * faixa.aliquota) / 100 - faixa.deducao)) : 0;
}

const somar = (eventos, filtro) => eventos.filter(filtro).reduce((total, e) => total + e.valor, 0);
const comissaoAprovada = (e) => !e.comissao || e.aprovado;

// CLT: encargos e provisões. Diarista: diária x dias trabalhados, sem encargos de CLT.
export function calcularItem(funcionario, item, eventos, encargos) {
  const proventos = somar(eventos, (e) => e.tipo === 'provento' && comissaoAprovada(e));
  const descontos = somar(eventos, (e) => e.tipo === 'desconto');

  if (funcionario.vinculo === 'diarista') {
    const base = funcionario.valor_diaria * (item.dias_trabalhados || 0);
    const bruto = base + proventos;
    return { base, proventos, descontos, inss: 0, irrf: 0, fgts: 0, prov_13: 0, prov_ferias: 0, bruto, liquido: bruto - descontos };
  }
  const base = funcionario.salario_base;
  const bruto = base + proventos;
  const inss = calcularInss(bruto, encargos.inss);
  const irrf = calcularIrrf(bruto - inss - funcionario.dependentes * encargos.deducaoDependente, encargos.irrf);
  return {
    base, proventos, descontos, inss, irrf,
    fgts: Math.round((bruto * encargos.fgtsPct) / 100),
    prov_13: Math.round(bruto / 12),
    prov_ferias: Math.round(((bruto / 12) * 4) / 3), // 1/12 do salário + 1/3 constitucional
    bruto, liquido: bruto - inss - irrf - descontos,
  };
}
