// Roteador: encontra a rota, exige login (por padrão), lê e valida o corpo/consulta e executa o tratador.
import { configuracao } from '../configuracao.js';
import { ErroNegocio } from '../erros.js';
import { validar } from '../validacao/validador.js';
import { lerBytes, lerJson } from './corpo.js';
import { Arquivo, enviarArquivo, enviarJson } from './resposta.js';
import { lerToken, validar as sessaoValida } from './sessoes.js';

const PADROES = { id: '\\d{1,10}', item: '\\d{1,10}', dia: '\\d{4}-\\d{2}-\\d{2}', mes: '\\d{4}-\\d{2}', tipo: '[a-z]{1,20}', grupo: 'formas|categorias' };
const NUMERICOS = new Set(['id', 'item']);

const compilar = (caminho) => new RegExp(`^${caminho.replace(/:(\w+)/g, (_, nome) => `(?<${nome}>${PADROES[nome]})`)}$`);

export function criarRoteador() {
  const rotas = [];
  const adicionar = (metodo, caminho, opcoes, tratador) => rotas.push({ metodo, expressao: compilar(caminho), opcoes, tratador });

  return {
    // Rotas exigem sessão válida, exceto as marcadas como públicas.
    privada: (metodo, caminho, opcoes, tratador) => adicionar(metodo, caminho, { ...opcoes, publica: false }, tratador),
    publica: (metodo, caminho, opcoes, tratador) => adicionar(metodo, caminho, { ...opcoes, publica: true }, tratador),

    async despachar(req, res, url) {
      const token = lerToken(req);
      const autenticado = sessaoValida(token);
      const candidatas = rotas.map((r) => ({ r, m: r.expressao.exec(url.pathname) })).filter((x) => x.m);
      const algumaPublica = candidatas.some((x) => x.r.opcoes.publica);
      // Nega por padrão: sem sessão válida, tudo que não for público responde 401 (sem revelar se a rota existe).
      if (!autenticado && !algumaPublica) throw new ErroNegocio('Faça login para continuar.', 401);
      if (candidatas.length === 0) throw new ErroNegocio('Rota não encontrada.', 404);
      const escolhida = candidatas.find((x) => x.r.metodo === req.method);
      if (!escolhida) throw new ErroNegocio('Método não permitido.', 405);

      const { r: rota, m: correspondencia } = escolhida;
      if (!rota.opcoes.publica && !autenticado) throw new ErroNegocio('Faça login para continuar.', 401);

      const params = Object.fromEntries(Object.entries(correspondencia.groups ?? {}).map(([k, v]) => [k, NUMERICOS.has(k) ? Number(v) : v]));
      const consulta = validar(rota.opcoes.consulta ?? {}, Object.fromEntries(url.searchParams), { coagir: true });
      let corpo = {}, bytes = null;
      if (rota.opcoes.corpo === 'bruto') bytes = await lerBytes(req, configuracao.limites.backup);
      else if (req.method !== 'GET' && req.method !== 'HEAD') {
        const entrada = await lerJson(req, configuracao.limites.corpoJson);
        corpo = rota.opcoes.corpo ? validar(rota.opcoes.corpo, entrada) : {};
      }

      const cabecalhosExtras = { 'Cache-Control': 'no-store' };
      const contexto = {
        params, consulta, corpo, bytes, token, autenticado, cabecalhos: req.headers,
        definirCookie: (valor) => { cabecalhosExtras['Set-Cookie'] = valor; },
      };
      const resultado = await rota.tratador(contexto);
      if (resultado instanceof Arquivo) return enviarArquivo(res, resultado, cabecalhosExtras);
      return enviarJson(res, 200, resultado ?? { ok: true }, cabecalhosExtras);
    },
  };
}
