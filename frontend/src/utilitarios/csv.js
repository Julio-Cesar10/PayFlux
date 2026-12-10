// Exportação de tabelas para planilha (CSV com separador ponto e vírgula, aberto direto no Excel).
export function baixarCSV(nome, colunas, linhas) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [colunas, ...linhas].map((l) => l.map(esc).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click();
}
