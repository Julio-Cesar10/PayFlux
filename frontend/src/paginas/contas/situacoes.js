// Apresentação das situações de uma conta e filtro das listas.
export const SELOS_DE_SITUACAO = { quitada: ['ok', 'Quitada'], atraso: ['neg', 'Em atraso'], pendente: ['aviso', 'Pendente'] };

export const filtrar = (l, f, campos) => l.filter((c) => (!f.sit || c.situacao === f.sit) && (!f.busca || campos.some((k) => String(c[k] ?? '').toLowerCase().includes(f.busca.toLowerCase()))));
