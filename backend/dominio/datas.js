// Datas e meses no horário local (a loja trabalha no fuso do computador).
const dois = (n) => String(n).padStart(2, '0');

export function agora() {
  const d = new Date();
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
}
export const hoje = () => agora().slice(0, 10);
export const mesAtual = () => hoje().slice(0, 7);

export function somaMeses(mes, n) {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(ano, m - 1 + n, 1);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}`;
}
export function limitesDoMes(mes) { return [`${mes}-01`, `${somaMeses(mes, 1)}-01`]; }
export function diasNoMes(mes) { const [ano, m] = mes.split('-').map(Number); return new Date(ano, m, 0).getDate(); }
export function dataMaisDias(dias) {
  const d = new Date(); d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
export const diasEntre = (inicio, fim) => Math.floor((new Date(`${fim}T12:00:00`) - new Date(`${inicio}T12:00:00`)) / 864e5);
