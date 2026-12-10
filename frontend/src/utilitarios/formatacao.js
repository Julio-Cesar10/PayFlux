// Formatação e conversão de valores (dinheiro em centavos, datas em português).
export const reais = (c) => ((c ?? 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// "1.234,56" | "12,5" | "12.50" -> centavos (null se inválido)
export function centavos(s) {
  if (typeof s === 'number') return Math.round(s * 100);
  let t = String(s ?? '').trim().replace(/[R$\s]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
export const paraInput = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
export const dataBR = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
export const horaBR = (d) => (d ? `${dataBR(d)} ${d.slice(11, 16)}` : '');
export const mesBR = (m) => { const [a, n] = m.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][n - 1]}/${a}`; };
export const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const mesISO = () => hojeISO().slice(0, 7);
