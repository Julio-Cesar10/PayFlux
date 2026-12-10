// Erros previsíveis da aplicação: viram respostas HTTP com mensagem segura para o usuário.
export class ErroNegocio extends Error {
  constructor(mensagem, status = 400) { super(mensagem); this.status = status; }
}
export class ErroValidacao extends ErroNegocio {
  constructor(detalhes) { super(detalhes.join(' '), 400); this.detalhes = detalhes; }
}
export const exigir = (condicao, mensagem, status = 400) => { if (!condicao) throw new ErroNegocio(mensagem, status); };
