// Mensagens rápidas (sucesso e erro) disponíveis para toda a interface.
import { createContext, useContext } from 'react';

export const AvisoContexto = createContext(() => {});
export const useAviso = () => useContext(AvisoContexto);
