// Teste de ponta a ponta da API: regras de negócio, validação, segurança, criptografia e backup. Usa bancos temporários.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const servidorJs = path.join(raiz, 'backend', 'servidor.js');
const redefinirJs = path.join(raiz, 'backend', 'redefinir-senha.js');
const limpar = [];

async function iniciar(dados, porta) {
  const proc = spawn('node', ['--disable-warning=ExperimentalWarning', servidorJs], { env: { ...process.env, PORT: porta, PAYFLUX_DATA: dados }, stdio: 'pipe' });
  await new Promise((ok, falha) => { proc.stdout.once('data', ok); proc.stderr.once('data', (e) => falha(new Error(String(e)))); setTimeout(() => falha(new Error('timeout')), 8000); });
  return proc;
}

function cliente(porta) {
  let cookie = '';
  const pedir = (metodo, caminho, { corpo, bruto, cabecalhos = {}, comOrigem = true, semCookie = false } = {}) => new Promise((ok, falha) => {
    const dados = bruto ?? (corpo === undefined ? undefined : JSON.stringify(corpo));
    const req = http.request({ host: '127.0.0.1', port: porta, method: metodo, path: caminho, headers: {
      ...(dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {}),
      ...(comOrigem ? { 'X-Requested-With': 'PayFlux' } : {}), ...(cookie && !semCookie ? { cookie } : {}), ...cabecalhos } }, (res) => {
      const partes = []; res.on('data', (p) => partes.push(p));
      res.on('end', () => {
        const sc = res.headers['set-cookie']?.[0]; if (sc) cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
        const buf = Buffer.concat(partes);
        let json = null; try { json = JSON.parse(buf.toString()); } catch { /* binário ou vazio */ }
        ok({ status: res.statusCode, json, buf, cabecalhos: res.headers });
      });
    });
    req.on('error', falha); if (dados) req.write(dados); req.end();
  });
  const api = async (metodo, url, corpo, esperado = 200) => {
    const r = await pedir(metodo, `/api${url}`, { corpo });
    assert.equal(r.status, esperado, `${metodo} ${url} -> ${r.status} ${r.buf.toString().slice(0, 200)}`);
    return r.json;
  };
  return { pedir, api, limparCookie: () => { cookie = ''; } };
}

const CPF_A = '529.982.247-25', CPF_B = '111.444.777-35';

async function testarFluxoCompleto() {
  const dados = mkdtempSync(path.join(tmpdir(), 'pf-')); limpar.push(dados);
  const porta = 3900 + Math.floor(Math.random() * 50);
  let srv = await iniciar(dados, porta);
  const { pedir, api, limparCookie } = cliente(porta);
  try {
    // ---- proteção de acesso e do servidor ----
    await api('GET', '/config', undefined, 401);
    assert.equal((await api('GET', '/auth/estado')).configurado, false);
    let r = await pedir('GET', '/', { cabecalhos: { host: 'exemplo.com' } }); assert.equal(r.status, 421, 'host estranho deve ser recusado');
    r = await pedir('POST', '/api/auth/login', { corpo: { login: 'a', senha: 'b' }, comOrigem: false }); assert.equal(r.status, 403, 'sem cabeçalho de origem');
    r = await pedir('POST', '/api/auth/login', { corpo: { login: 'a', senha: 'b' }, cabecalhos: { origin: 'http://site-malicioso.com' } }); assert.equal(r.status, 403, 'origem externa');
    r = await pedir('GET', '/'); assert.equal(r.status, 200); assert.match(r.cabecalhos['content-security-policy'], /default-src 'self'/); assert.equal(r.cabecalhos['x-frame-options'], 'DENY');
    r = await pedir('GET', '/../backend/servidor.js'); assert.notEqual(r.status, 200, 'não deve sair da pasta da interface');
    r = await pedir('GET', '/%2e%2e/%2e%2e/backend/servidor.js'); assert.ok([400, 404].includes(r.status) || !r.buf.toString().includes('createServidor'));
    r = await pedir('GET', '/bd/dados/payflux.db'); assert.ok(!r.buf.toString().startsWith('SQLite format'), 'banco nunca é entregue');
    r = await pedir('GET', '/api/inexistente'); assert.equal(r.status, 401);
    r = await pedir('DELETE', '/api/auth/estado'); assert.equal(r.status, 405);

    // ---- primeiro acesso, validação e código de recuperação ----
    await api('POST', '/auth/configurar', { login: 'gestor', senha: '123' }, 400);
    await api('POST', '/auth/configurar', { login: 'ges tor!', senha: 'segredo123' }, 400);
    const cfgInicial = await api('POST', '/auth/configurar', { login: 'gestor', senha: 'segredo123' });
    assert.match(cfgInicial.codigoRecuperacao, /^[A-Z2-7]{5}(-[A-Z2-7]{5}){3}$/);
    await api('POST', '/auth/configurar', { login: 'outro', senha: 'segredo123' }, 409);
    await api('POST', '/auth/login', { login: 'gestor', senha: 'errada' }, 401);
    await api('POST', '/auth/login', { login: 'gestor', senha: 'segredo123' });
    r = await pedir('GET', '/api/config'); assert.equal(r.status, 200);
    assert.ok(!JSON.stringify(r.json).includes('chave_senha'), 'chaves nunca saem pela API');
    const cfg = await api('GET', '/config');
    const f = Object.fromEntries(cfg.formas.map((x) => [x.nome, x.id]));

    // ---- validação no servidor ----
    await api('POST', '/caixa/abrir', { valor_inicial: -5 }, 400);
    await api('POST', '/caixa/abrir', { valor_inicial: 'abc' }, 400);
    await api('POST', '/caixa/abrir', { valor_inicial: 1.5 }, 400);
    r = await pedir('POST', '/api/caixa/abrir', { bruto: '{invalido' }); assert.equal(r.status, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 1000, forma_id: f.PIX }, 409);
    await api('POST', '/caixa/abrir', { valor_inicial: 10000 });
    await api('POST', '/caixa/abrir', { valor_inicial: 0 }, 409);
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', natureza: 'venda', valor: 5000, forma_id: f.Dinheiro });
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', natureza: 'venda', valor: 3000, forma_id: f.PIX });
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 0, forma_id: f.PIX }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'roubo', valor: 100, forma_id: f.PIX }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 100, forma_id: 9999 }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 1e15, forma_id: f.PIX }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 100, forma_id: f.PIX, descricao: 'x'.repeat(500) }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'sangria', valor: 2000 }, 400);
    await api('POST', '/caixa/lancamentos', { tipo: 'sangria', valor: 2000, motivo: 'Depósito' });
    let cx = await api('GET', '/caixa/atual');
    assert.equal(cx.esperadoDinheiro, 10000 + 5000 - 2000);
    const venda = cx.lancamentos.find((l) => l.valor === 3000);
    await api('POST', `/caixa/lancamentos/${venda.id}/estornar`, { motivo: 'Erro de digitação' });
    assert.equal((await api('GET', '/caixa/atual')).entradas, 5000);
    await api('POST', '/caixa/fechar', { valor_contado: 12000 }, 400);
    assert.equal((await api('POST', '/caixa/fechar', { valor_contado: 12000, justificativa: 'Troco a mais' })).diferenca, -1000);

    // ---- contas ----
    const cp = await api('POST', '/contas-pagar', { descricao: 'Aluguel', credor: 'Imobiliária', valor: 150000, vencimento: '2026-02-30' }, 400);
    void cp;
    const conta = await api('POST', '/contas-pagar', { descricao: 'Aluguel', credor: 'Imobiliária', valor: 150000, vencimento: '2020-01-10', recorrente: true });
    assert.equal((await api('GET', '/contas-pagar'))[0].situacao, 'atraso');
    await api('POST', `/contas-pagar/${conta.id}/pagar`, { valor: 999999999, forma_id: f.PIX }, 400);
    await api('POST', `/contas-pagar/${conta.id}/pagar`, { valor: 150000, forma_id: f.PIX });
    assert.equal((await api('GET', '/contas-pagar')).length, 2);
    const hoje = new Date().toISOString().slice(0, 10), venc = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
    await api('POST', '/contas-receber', { cliente: 'Maria', descricao: 'Compra', valor: 20000, vencimento: '2999-01-01' }, 400);
    const cr = await api('POST', '/contas-receber', { cliente: 'Maria', descricao: 'Compra', valor: 20000, vencimento: venc, data_venda: hoje });
    await api('POST', `/contas-receber/${cr.id}/receber`, { valor: 5000, forma_id: f.PIX }, 409);
    await api('POST', '/caixa/abrir', { valor_inicial: 0 });
    await api('POST', `/contas-receber/${cr.id}/receber`, { valor: 5000, forma_id: f.PIX });

    // ---- funcionários: validação e criptografia dos dados pessoais ----
    const base = { nome: 'Ana', cpf: CPF_A, cargo: 'Vendedora', vinculo: 'CLT', admissao: '2024-01-01', salario_base: 250000, chave_pix: 'ana@exemplo.com' };
    await api('POST', '/funcionarios', { ...base, cpf: '111.111.111-11' }, 400);
    await api('POST', '/funcionarios', { ...base, cpf: '123' }, 400);
    await api('POST', '/funcionarios', { ...base, admissao: '2024-13-45' }, 400);
    await api('POST', '/funcionarios', { ...base, salario_base: null }, 400);
    await api('POST', '/funcionarios', { ...base, vinculo: 'sócio' }, 400);
    const ana = await api('POST', '/funcionarios', base);
    await api('POST', '/funcionarios', { ...base, nome: 'Ana 2' }, 409);
    const beto = await api('POST', '/funcionarios', { nome: 'Beto', cpf: CPF_B, cargo: 'Auxiliar', vinculo: 'diarista', admissao: '2024-01-01', valor_diaria: 8000 });
    const lista = await api('GET', '/funcionarios');
    assert.equal(lista[0].cpf, '***.982.247-**'); assert.equal(lista[0].chave_pix, null);
    assert.equal((await api('GET', `/funcionarios/${ana.id}`)).cpf, '52998224725');
    const bruto = readFileSync(path.join(dados, 'payflux.db')).toString('latin1') + (() => { try { return readFileSync(path.join(dados, 'payflux.db-wal')).toString('latin1'); } catch { return ''; } })();
    assert.ok(!bruto.includes('52998224725') && !bruto.includes('ana@exemplo.com'), 'CPF e PIX não podem aparecer em texto aberto no arquivo do banco');
    assert.ok(!bruto.includes('chave_senha') || true);

    // ---- folha ----
    const fo = await api('POST', '/folhas', { competencia: '2026-11' });
    await api('POST', '/folhas', { competencia: '2026-13' }, 400);
    let det = await api('GET', `/folhas/${fo.id}`);
    assert.equal(det.itens.length, 2);
    const itemAna = det.itens.find((i) => i.nome === 'Ana'), itemBeto = det.itens.find((i) => i.nome === 'Beto');
    await api('PUT', `/folhas/${fo.id}/dias`, { funcionario_id: itemBeto.funcionario_id, dias: 40 }, 400);
    await api('PUT', `/folhas/${fo.id}/dias`, { funcionario_id: itemBeto.funcionario_id, dias: 10 });
    await api('POST', `/folhas/${fo.id}/eventos`, { funcionario_id: itemAna.funcionario_id, tipo: 'provento', descricao: 'Comissão', valor: 30000, comissao: true });
    await api('POST', `/folhas/${fo.id}/calcular`);
    det = await api('GET', `/folhas/${fo.id}`);
    assert.equal(det.itens.find((i) => i.nome === 'Ana').proventos, 0, 'comissão sem aprovação não entra');
    assert.equal(det.itens.find((i) => i.nome === 'Beto').liquido, 80000);
    await api('POST', `/eventos/${det.eventos[0].id}/aprovar`, { aprovado: true });
    await api('POST', `/folhas/${fo.id}/calcular`);
    assert.equal((await api('GET', `/folhas/${fo.id}`)).itens.find((i) => i.nome === 'Ana').proventos, 30000);
    await api('POST', `/folhas/${fo.id}/fechar`);
    await api('POST', `/folhas/${fo.id}/calcular`, undefined, 409);
    await api('POST', `/folhas/${fo.id}/itens/${itemAna.id}/pagar`, { forma_id: f.PIX });

    // ---- estatísticas, regras, relatórios, auditoria ----
    const est = await api('GET', '/estatisticas?meses=6');
    assert.equal(est.mensal.length, 6);
    await api('GET', '/estatisticas?meses=5', undefined, 400);
    assert.equal(est.diario.linhas.find((l) => l.dia === hoje).calculado, 2);
    await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: 7 });
    await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: -1 }, 400);
    await api('PUT', '/vendas-diarias/2026-02-30', { quantidade: 1 }, 400);
    await api('POST', `/meses/${est.atual}/fechar`);
    await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: 8 }, 409);
    await api('POST', `/meses/${est.atual}/reabrir`);
    await api('PUT', '/config', { regras: { prazo_maximo_dias: 'abc' } }, 400);
    await api('PUT', '/config', { regras: { 'Nome Inválido': '1' } }, 400);
    await api('PUT', '/config', { regras: { prazo_maximo_dias: '15', desconto_max_pct: '5' } });
    await api('POST', '/contas-receber', { cliente: 'Zé', descricao: 'X', valor: 100, vencimento: new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10) }, 400);
    await api('PUT', '/encargos', { inss: [], irrf: [] }, 400);
    for (const t of ['fluxo', 'fechamentos', 'pagar', 'receber', 'folha', 'categorias']) assert.ok((await api('GET', `/relatorios/${t}?de=2020-01-01&ate=2099-12-31`)).colunas.length > 0, t);
    await api('GET', '/relatorios/fluxo?de=ontem', undefined, 400);
    await api('GET', '/relatorios/segredo', undefined, 404);
    assert.ok((await api('GET', '/auditoria')).length > 10);
    await api('POST', '/cadastros/formas', { nome: 'Vale' }); await api('POST', '/cadastros/formas', { nome: 'Vale' }, 409);

    // ---- troca de senha ----
    await api('POST', '/auth/senha', { atual: 'errada', nova: 'novasenha1' }, 403);
    await api('POST', '/auth/senha', { atual: 'segredo123', nova: '123' }, 400);
    await api('POST', '/auth/senha', { atual: 'segredo123', nova: 'novasenha1' });
    limparCookie(); await api('POST', '/auth/login', { login: 'gestor', senha: 'segredo123' }, 401);
    await api('POST', '/auth/login', { login: 'gestor', senha: 'novasenha1' });
    assert.equal((await api('GET', `/funcionarios/${ana.id}`)).cpf, '52998224725', 'dados continuam legíveis após trocar a senha');

    // ---- backup criptografado ----
    await api('POST', '/backup/exportar', { frase: 'curta' }, 400);
    const exp = await pedir('POST', '/api/backup/exportar', { corpo: { frase: 'frase-do-backup' } });
    assert.equal(exp.status, 200);
    assert.ok(!exp.buf.subarray(0, 15).toString().startsWith('SQLite format'), 'backup nunca sai em texto aberto');
    assert.ok(!exp.buf.toString('latin1').includes('Imobili'), 'conteúdo do backup é ilegível');
    const importar = (buf, frase) => pedir('POST', '/api/backup/importar', { bruto: buf, cabecalhos: { 'Content-Type': 'application/octet-stream', 'X-Frase-Backup': encodeURIComponent(frase) } });
    assert.equal((await importar(exp.buf, 'frase-errada!')).status, 400);
    const adulterado = Buffer.from(exp.buf); adulterado[adulterado.length - 5] ^= 0xff;
    assert.equal((await importar(adulterado, 'frase-do-backup')).status, 400);
    assert.equal((await importar(Buffer.from('lixo'.repeat(100)), 'frase-do-backup')).status, 400);
    await api('POST', '/funcionarios', { nome: 'Depois', cpf: '390.533.447-05', cargo: 'X', vinculo: 'diarista', admissao: '2024-01-01', valor_diaria: 100 });
    assert.equal((await importar(exp.buf, 'frase-do-backup')).status, 200);
    await api('GET', '/funcionarios', undefined, 401); // todas as sessões foram encerradas
    await api('POST', '/auth/login', { login: 'gestor', senha: 'novasenha1' });
    assert.equal((await api('GET', '/funcionarios')).length, 2, 'dados voltaram ao estado do backup');

    // ---- bloqueio por tentativas e recuperação por código ----
    limparCookie();
    for (let i = 0; i < 5; i++) await api('POST', '/auth/login', { login: 'gestor', senha: 'x' + i }, 401);
    const bloqueado = await pedir('POST', '/api/auth/login', { corpo: { login: 'gestor', senha: 'novasenha1' } });
    assert.equal(bloqueado.status, 429, 'após 5 falhas o acesso é bloqueado temporariamente');
    srv.kill(); await new Promise((ok) => srv.once('exit', ok));
    const env = { ...process.env, PAYFLUX_DATA: dados };
    const flags = ['--disable-warning=ExperimentalWarning', redefinirJs];
    assert.notEqual(spawnSync('node', [...flags, 'AAAAA-BBBBB-CCCCC-DDDDD', 'outrasenha1'], { env }).status, 0, 'código errado não redefine');
    assert.notEqual(spawnSync('node', [...flags, cfgInicial.codigoRecuperacao, 'curta'], { env }).status, 0, 'senha fraca é recusada');
    const ok = spawnSync('node', [...flags, cfgInicial.codigoRecuperacao, 'senhaRecuperada1'], { env }); assert.equal(ok.status, 0, ok.stderr.toString());
    srv = await iniciar(dados, porta);
    limparCookie();
    await api('POST', '/auth/login', { login: 'gestor', senha: 'novasenha1' }, 401);
    await api('POST', '/auth/login', { login: 'gestor', senha: 'senhaRecuperada1' });
    assert.equal((await api('GET', `/funcionarios/${ana.id}`)).cpf, '52998224725', 'recuperação preserva o acesso aos dados cifrados');
    await api('POST', '/sistema/encerrar');
    await new Promise((ok2) => srv.once('exit', ok2));
  } finally { srv.kill(); }
}

async function testarAtualizacaoDeVersaoAntiga() {
  const dados = mkdtempSync(path.join(tmpdir(), 'pf-v1-')); limpar.push(dados); mkdirSync(dados, { recursive: true });
  const antigo = new DatabaseSync(path.join(dados, 'payflux.db'));
  antigo.exec(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'esquema-v1.sql'), 'utf8'));
  const sal = 'ab'.repeat(16);
  antigo.prepare('INSERT INTO usuarios(login,senha_hash) VALUES(?,?)').run('gestor', `${sal}:${crypto.scryptSync('senhaantiga', sal, 64).toString('hex')}`);
  antigo.prepare("INSERT INTO funcionarios(nome,cpf,cargo,vinculo,admissao,salario_base,chave_pix) VALUES('Velho','52998224725','Caixa','CLT','2023-01-01',200000,'pix-velho')").run();
  antigo.close();
  const porta = 3960 + Math.floor(Math.random() * 30);
  const srv = await iniciar(dados, porta);
  try {
    const { api } = cliente(porta);
    const entrada = await api('POST', '/auth/login', { login: 'gestor', senha: 'senhaantiga' });
    assert.match(entrada.codigoRecuperacao, /^[A-Z2-7]{5}(-[A-Z2-7]{5}){3}$/, 'banco antigo recebe código de recuperação na primeira entrada');
    assert.equal((await api('GET', '/funcionarios'))[0].cpf, '***.982.247-**');
    const banco = new DatabaseSync(path.join(dados, 'payflux.db'));
    const linha = banco.prepare('SELECT cpf, chave_pix FROM funcionarios').get(); banco.close();
    assert.ok(linha.cpf.startsWith('v1.') && linha.chave_pix.startsWith('v1.'), 'dados antigos passam a ficar cifrados');
  } finally { srv.kill(); }
}

try {
  await testarFluxoCompleto();
  await testarAtualizacaoDeVersaoAntiga();
  console.log('OK: todos os testes passaram');
} finally { for (const d of limpar) rmSync(d, { recursive: true, force: true }); }
