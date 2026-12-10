export async function api(url, { method = 'GET', body } = {}) {
  const r = await fetch('/api' + url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  const d = t ? JSON.parse(t) : null;
  if (!r.ok) {
    if (r.status === 401 && !url.startsWith('/auth/')) window.dispatchEvent(new Event('pf-sair'));
    throw new Error(d?.erro || 'Erro inesperado.');
  }
  return d;
}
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
export function baixarCSV(nome, colunas, linhas) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [colunas, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click();
}
