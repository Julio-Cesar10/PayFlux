import { useCallback, useEffect, useState } from 'react';
import { api } from '../servicos/api.js';
import { useAviso } from '../contextos/aviso.jsx';

// Carrega dados da API e devolve [dados, recarregar].
export function useDados(url) {
  const [dados, setDados] = useState(null);
  const aviso = useAviso();
  const carregar = useCallback(() => api(url).then(setDados).catch((e) => aviso(e.message, true)), [url]);
  useEffect(() => { carregar(); }, [carregar]);
  return [dados, carregar];
}
// Executa uma ação da API, mostra o resultado e recarrega.
export function useAcao(recarregar) {
  const aviso = useAviso();
  return async (url, opcoes, ok) => {
    try { const r = await api(url, opcoes); if (ok) aviso(ok); await recarregar?.(); return r; }
    catch (e) { aviso(e.message, true); return null; }
  };
}
