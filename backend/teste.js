// Teste de ponta a ponta da API (usa um banco temporário).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const dados = mkdtempSync(path.join(tmpdir(), 'pf-'));
const porta = 3900 + Math.floor(Math.random() * 90);
const srv = spawn('node', [new URL('./server.js', import.meta.url).pathname], { env: { ...process.env, PORT: porta, PAYFLUX_DATA: dados }, stdio: 'pipe' });
await new Promise((r) => srv.stdout.on('data', r));
let cookie = '';
const base = `http://127.0.0.1:${porta}`;
async function api(m, u, body, esperado = 200) {
  const r = await fetch(base + '/api' + u, { method: m, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const d = await r.json().catch(() => null);
  assert.equal(r.status, esperado, `${m} ${u} -> ${r.status} ${JSON.stringify(d)}`);
  return d;
}
try {
  await api('GET', '/config', null, 401);
  assert.equal((await api('GET', '/auth/estado')).configurado, false);
  await api('POST', '/auth/configurar', { login: 'gestor', senha: '123' }, 400);
  await api('POST', '/auth/configurar', { login: 'gestor', senha: 'segredo1' });
  await api('POST', '/auth/login', { login: 'gestor', senha: 'errada' }, 401);
  await api('POST', '/auth/login', { login: 'gestor', senha: 'segredo1' });
  await api('POST', '/auth/senha', { atual: 'errada', nova: 'novasenha1' }, 403);
  await api('POST', '/auth/senha', { atual: 'segredo1', nova: '123' }, 400);
  await api('POST', '/auth/senha', { atual: 'segredo1', nova: 'novasenha1' });
  await api('POST', '/auth/login', { login: 'gestor', senha: 'segredo1' }, 401);
  await api('POST', '/auth/login', { login: 'gestor', senha: 'novasenha1' });
  const cfg = await api('GET', '/config');
  const f = Object.fromEntries(cfg.formas.map((x) => [x.nome, x.id]));
  // caixa
  await api('POST', '/caixa/lancamentos', { tipo: 'entrada', valor: 1000, forma_id: f.PIX }, 409);
  await api('POST', '/caixa/abrir', { valor_inicial: 10000 });
  await api('POST', '/caixa/abrir', { valor_inicial: 0 }, 409);
  await api('POST', '/caixa/lancamentos', { tipo: 'entrada', natureza: 'venda', valor: 5000, forma_id: f.Dinheiro });
  await api('POST', '/caixa/lancamentos', { tipo: 'entrada', natureza: 'venda', valor: 3000, forma_id: f.PIX });
  const erro = await api('POST', '/caixa/lancamentos', { tipo: 'sangria', valor: 2000 }, 400);
  assert.match(erro.erro, /motivo/);
  await api('POST', '/caixa/lancamentos', { tipo: 'sangria', valor: 2000, motivo: 'Depósito' });
  let cx = await api('GET', '/caixa/atual');
  assert.equal(cx.esperadoDinheiro, 10000 + 5000 - 2000);
  const venda = cx.lancamentos.find((l) => l.valor === 3000);
  await api('POST', `/caixa/lancamentos/${venda.id}/estornar`, { motivo: 'Erro de digitação' });
  cx = await api('GET', '/caixa/atual');
  assert.equal(cx.entradas, 5000);
  await api('POST', '/caixa/fechar', { valor_contado: 12000 }, 400);
  const fe = await api('POST', '/caixa/fechar', { valor_contado: 12000, justificativa: 'Troco a mais' });
  assert.equal(fe.diferenca, -1000);
  // contas a pagar
  const cp = await api('POST', '/contas-pagar', { descricao: 'Aluguel', credor: 'Imobiliária', valor: 150000, vencimento: '2020-01-10', recorrente: true });
  let lista = await api('GET', '/contas-pagar');
  assert.equal(lista[0].situacao, 'atraso');
  await api('POST', `/contas-pagar/${cp.id}/pagar`, { valor: 999999999, forma_id: f.PIX }, 400);
  await api('POST', `/contas-pagar/${cp.id}/pagar`, { valor: 150000, forma_id: f.PIX });
  lista = await api('GET', '/contas-pagar');
  assert.equal(lista.length, 2); // gerou a próxima recorrência
  // venda a prazo
  await api('POST', '/contas-receber', { cliente: 'Maria', descricao: 'Compra', valor: 20000, vencimento: '2999-01-01' }, 400); // fora do prazo máximo
  const hoje = new Date().toISOString().slice(0, 10);
  const venc = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  const cr = await api('POST', '/contas-receber', { cliente: 'Maria', descricao: 'Compra', valor: 20000, vencimento: venc, data_venda: hoje });
  await api('POST', `/contas-receber/${cr.id}/receber`, { valor: 5000, forma_id: f.PIX }, 409); // sem caixa aberto
  await api('POST', '/caixa/abrir', { valor_inicial: 0 });
  await api('POST', `/contas-receber/${cr.id}/receber`, { valor: 5000, forma_id: f.PIX });
  assert.equal((await api('GET', '/contas-receber'))[0].pago, 5000);
  // funcionários e folha
  await api('POST', '/funcionarios', { nome: 'Ana', cpf: '111', cargo: 'Vendedora', vinculo: 'CLT', admissao: '2024-01-01', salario_base: 250000 });
  await api('POST', '/funcionarios', { nome: 'Beto', cpf: '222', cargo: 'Auxiliar', vinculo: 'diarista', admissao: '2024-01-01', valor_diaria: 8000 });
  await api('POST', '/funcionarios', { nome: 'Ana 2', cpf: '111', cargo: 'X', vinculo: 'CLT', admissao: '2024-01-01', salario_base: 1 }, 409);
  const fo = await api('POST', '/folhas', { competencia: '2026-11' });
  let det = await api('GET', `/folhas/${fo.id}`);
  assert.equal(det.itens.length, 2);
  const ana = det.itens.find((i) => i.nome === 'Ana'), beto = det.itens.find((i) => i.nome === 'Beto');
  await api('PUT', `/folhas/${fo.id}/dias`, { funcionario_id: beto.funcionario_id, dias: 10 });
  await api('POST', `/folhas/${fo.id}/eventos`, { funcionario_id: ana.funcionario_id, tipo: 'provento', descricao: 'Comissão', valor: 30000, comissao: true });
  await api('POST', `/folhas/${fo.id}/calcular`);
  det = await api('GET', `/folhas/${fo.id}`);
  const a1 = det.itens.find((i) => i.nome === 'Ana'), b1 = det.itens.find((i) => i.nome === 'Beto');
  assert.equal(a1.proventos, 0, 'comissão não aprovada não entra');
  assert.equal(b1.liquido, 80000);
  assert.equal(b1.inss, 0);
  assert.ok(a1.inss > 0 && a1.liquido < a1.bruto);
  await api('POST', `/eventos/${det.eventos[0].id}/aprovar`, { aprovado: true });
  await api('POST', `/folhas/${fo.id}/calcular`);
  assert.equal((await api('GET', `/folhas/${fo.id}`)).itens.find((i) => i.nome === 'Ana').proventos, 30000);
  await api('POST', `/folhas/${fo.id}/fechar`);
  await api('POST', `/folhas/${fo.id}/calcular`, null, 409);
  await api('POST', `/folhas/${fo.id}/itens/${a1.id}/pagar`, { forma_id: f.PIX });
  // estatísticas
  const est = await api('GET', '/estatisticas?meses=6');
  assert.equal(est.mensal.length, 6);
  assert.equal(est.mensal[0].mes, est.atual);
  const hojeLinha = est.diario.linhas.find((l) => l.dia === hoje);
  assert.equal(hojeLinha.calculado, 2); // 1 venda no caixa (a outra foi estornada) + 1 a prazo
  await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: 7 });
  assert.equal((await api('GET', '/estatisticas')).diario.linhas.find((l) => l.dia === hoje).quantidade, 7);
  await api('POST', `/meses/${est.atual}/fechar`);
  await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: 8 }, 409);
  await api('POST', `/meses/${est.atual}/reabrir`);
  await api('PUT', `/vendas-diarias/${hoje}`, { quantidade: 8 });
  // relatórios, auditoria, backup
  for (const t of ['fluxo', 'fechamentos', 'pagar', 'receber', 'folha', 'categorias']) {
    const r = await api('GET', `/relatorios/${t}?de=2020-01-01&ate=2999-12-31`);
    assert.ok(r.colunas.length > 0, t);
  }
  assert.ok((await api('GET', '/auditoria')).length > 10);
  const bk = await fetch(base + '/api/backup', { headers: { cookie } });
  const buf = Buffer.from(await bk.arrayBuffer());
  assert.equal(buf.subarray(0, 15).toString(), 'SQLite format 3');
  const imp = await fetch(base + '/api/backup/importar', { method: 'POST', headers: { cookie }, body: buf });
  assert.equal(imp.status, 200);
  assert.equal((await api('GET', '/funcionarios')).length, 2);
  const ruim = await fetch(base + '/api/backup/importar', { method: 'POST', headers: { cookie }, body: Buffer.from('lixo'.repeat(100)) });
  assert.equal(ruim.status, 400);
  assert.equal((await api('GET', '/funcionarios')).length, 2);
  console.log('OK: todos os testes passaram');
} finally { srv.kill(); rmSync(dados, { recursive: true, force: true }); }
