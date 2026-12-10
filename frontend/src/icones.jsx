// Ícones simples (traço) para o menu lateral.
const D = {
  painel: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  caixa: <><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5h3.7a1.8 1.8 0 0 1 0 3.6h-2.4a1.8 1.8 0 0 0 0 3.6H15" /></>,
  pagar: <path d="M7 17 17 7M8 7h9v9" />,
  receber: <path d="M17 7 7 17M16 17H7V8" />,
  func: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5a3 3 0 0 1 0 6M21 20c0-2.6-1.7-4.8-4-5.6" /></>,
  folha: <path d="M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" />,
  relatorios: <path d="M5 20V10M12 20V4M19 20v-8" />,
  config: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
  auditoria: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  sair: <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />,
  encerrar: <path d="M12 3v8M6.5 6.5a8 8 0 1 0 11 0" />,
  recolher: <path d="M15 6l-6 6 6 6" />,
  expandir: <path d="M9 6l6 6-6 6" />,
};
export const Icone = ({ nome }) => (
  <svg className="icone" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{D[nome]}</svg>
);
