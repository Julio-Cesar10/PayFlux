// Motor de validação do servidor: todo dado recebido é conferido, limpo e restrito aos campos esperados.
import { ErroValidacao } from '../erros.js';
import { normalizarCpf } from './cpf.js';

const CARACTERES_DE_CONTROLE = /[\u0000-\u001F\u007F]/g;
const MAXIMO_REAIS_EM_CENTAVOS = 10_000_000_000; // R$ 100 milhões

class ErroDeCampo extends Error {}
const falhar = (mensagem) => { throw new ErroDeCampo(mensagem); };

const dataReal = (texto) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const data = new Date(a, m - 1, d);
  return a >= 2000 && a <= 2100 && data.getMonth() === m - 1 && data.getDate() === d;
};

function inteiro(valor, regra, coagir) {
  if (coagir && typeof valor === 'string' && /^-?\d+$/.test(valor.trim())) valor = Number(valor);
  if (!Number.isSafeInteger(valor)) falhar('deve ser um número inteiro');
  if (valor < (regra.min ?? -Infinity)) falhar(`deve ser maior ou igual a ${regra.min}`);
  if (valor > (regra.max ?? Infinity)) falhar(`deve ser menor ou igual a ${regra.max}`);
  return valor;
}

const conversores = {
  texto(valor, regra) {
    if (typeof valor !== 'string') falhar('deve ser um texto');
    let texto = valor.replace(CARACTERES_DE_CONTROLE, '');
    if (!regra.preservar) texto = texto.trim();
    if (texto.length < (regra.min ?? 0)) falhar(`deve ter pelo menos ${regra.min} caracteres`);
    if (texto.length > regra.max) falhar(`deve ter no máximo ${regra.max} caracteres`);
    if (regra.formato && !regra.formato.test(texto)) falhar('tem formato inválido');
    return texto;
  },
  inteiro,
  id: (valor, regra, coagir) => inteiro(valor, { min: 1, max: 2 ** 31 - 1 }, coagir),
  dinheiro: (valor, regra, coagir) => inteiro(valor, { min: regra.min ?? 1, max: MAXIMO_REAIS_EM_CENTAVOS }, coagir),
  numero(valor, regra, coagir) {
    if (coagir && typeof valor === 'string') valor = Number(valor.replace(',', '.'));
    if (typeof valor !== 'number' || !Number.isFinite(valor)) falhar('deve ser um número');
    if (valor < (regra.min ?? -Infinity) || valor > (regra.max ?? Infinity)) falhar(`deve estar entre ${regra.min} e ${regra.max}`);
    return valor;
  },
  booleano(valor) {
    if (valor === true || valor === 1 || valor === '1' || valor === 'true') return true;
    if (valor === false || valor === 0 || valor === '0' || valor === 'false') return false;
    return falhar('deve ser verdadeiro ou falso');
  },
  data: (valor) => (typeof valor === 'string' && dataReal(valor) ? valor : falhar('deve ser uma data válida (AAAA-MM-DD)')),
  mes: (valor) => (typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : falhar('deve ser um mês válido (AAAA-MM)')),
  enumerado(valor, regra, coagir) {
    const candidato = coagir && typeof regra.opcoes[0] === 'number' ? Number(valor) : valor;
    return regra.opcoes.includes(candidato) ? candidato : falhar(`deve ser um destes: ${regra.opcoes.join(', ')}`);
  },
  cpf: (valor) => normalizarCpf(valor) ?? falhar('é inválido'),
  mapa(valor, regra) {
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) falhar('formato inválido');
    const entradas = Object.entries(valor);
    if (entradas.length > 40) falhar('tem itens demais');
    return Object.fromEntries(entradas.map(([chave, v]) => {
      if (!regra.chave.test(chave)) falhar(`o nome "${chave.slice(0, 20)}" é inválido`);
      return [chave, conversores.texto(typeof v === 'number' ? String(v) : v, { max: regra.maximoValor ?? 100 })];
    }));
  },
  lista(valor, regra) {
    if (!Array.isArray(valor)) falhar('deve ser uma lista');
    if (valor.length < (regra.min ?? 0) || valor.length > (regra.max ?? 50)) falhar(`deve ter entre ${regra.min ?? 0} e ${regra.max ?? 50} itens`);
    return valor.map((item) => validar(regra.itens, item));
  },
};

export function validarCampo(regra, valor, coagir = false) {
  return conversores[regra.tipo](valor, regra, coagir);
}

const vazio = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// Construtores de regras de campo, usados nos esquemas.
export const campo = {
  texto: (o = {}) => ({ tipo: 'texto', max: 200, ...o }),
  inteiro: (o = {}) => ({ tipo: 'inteiro', ...o }),
  id: (o = {}) => ({ tipo: 'id', ...o }),
  dinheiro: (o = {}) => ({ tipo: 'dinheiro', ...o }),
  numero: (o = {}) => ({ tipo: 'numero', ...o }),
  booleano: (o = {}) => ({ tipo: 'booleano', ...o }),
  data: (o = {}) => ({ tipo: 'data', ...o }),
  mes: (o = {}) => ({ tipo: 'mes', ...o }),
  cpf: (o = {}) => ({ tipo: 'cpf', ...o }),
  opcoes: (opcoes, o = {}) => ({ tipo: 'enumerado', opcoes, ...o }),
  mapa: (o = {}) => ({ tipo: 'mapa', chave: /^[a-z0-9_]{1,40}$/, ...o }),
  lista: (itens, o = {}) => ({ tipo: 'lista', itens, ...o }),
};
export const esquema = (campos, regras = []) => ({ campos, regras });

// Valida "entrada" contra o esquema. Devolve só os campos previstos (ausentes opcionais viram null).
export function validar(modelo, entrada, { coagir = false } = {}) {
  const { campos, regras = [] } = modelo.campos ? modelo : { campos: modelo };
  if (typeof entrada !== 'object' || entrada === null || Array.isArray(entrada)) throw new ErroValidacao(['Dados inválidos.']);
  const limpo = {}, erros = [];
  for (const [nome, regra] of Object.entries(campos)) {
    const rotulo = regra.rotulo ?? nome;
    if (vazio(entrada[nome])) {
      if (regra.obrigatorio) erros.push(`${rotulo}: é obrigatório.`);
      limpo[nome] = regra.padrao ?? null;
      continue;
    }
    try { limpo[nome] = validarCampo(regra, entrada[nome], coagir); }
    catch (e) { if (!(e instanceof ErroDeCampo)) throw e; erros.push(`${rotulo}: ${e.message}.`); }
  }
  if (erros.length === 0) for (const regra of regras) { const mensagem = regra(limpo); if (mensagem) erros.push(mensagem); }
  if (erros.length) throw new ErroValidacao(erros);
  return limpo;
}

// Valida um único valor (usado para regras configuráveis). Lança ErroValidacao com o rótulo informado.
export function validarValor(regra, valor, rotulo) {
  try { return validarCampo(regra, valor, true); }
  catch (e) { if (!(e instanceof ErroDeCampo)) throw e; throw new ErroValidacao([`${rotulo}: ${e.message}.`]); }
}
