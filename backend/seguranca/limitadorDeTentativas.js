// Bloqueia temporariamente após várias tentativas de senha erradas.
import { configuracao } from '../configuracao.js';
import { ErroNegocio } from '../erros.js';

let falhas = 0;
let bloqueadoAte = 0;

export const limitadorDeTentativas = {
  verificar() {
    if (Date.now() < bloqueadoAte) {
      const minutos = Math.ceil((bloqueadoAte - Date.now()) / 60e3);
      throw new ErroNegocio(`Muitas tentativas. Aguarde ${minutos} minuto(s) e tente novamente.`, 429);
    }
  },
  registrarFalha() {
    falhas += 1;
    if (falhas >= configuracao.login.maximoFalhas) { bloqueadoAte = Date.now() + configuracao.login.bloqueioMs; falhas = 0; }
  },
  registrarSucesso() { falhas = 0; },
  reiniciar() { falhas = 0; bloqueadoAte = 0; },
};
