// Cliente da API do PayFlux. Todas as chamadas levam o cabeçalho que comprova que partem da própria interface.
const CABECALHO_DE_ORIGEM = { 'X-Requested-With': 'PayFlux' };

async function responder(resposta, url) {
  const texto = await resposta.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!resposta.ok) {
    if (resposta.status === 401 && !url.startsWith('/auth/')) window.dispatchEvent(new Event('pf-sair'));
    throw new Error(dados?.erro || 'Erro inesperado.');
  }
  return dados;
}

export async function api(url, { method = 'GET', body } = {}) {
  const resposta = await fetch(`/api${url}`, {
    method, credentials: 'same-origin',
    headers: { ...CABECALHO_DE_ORIGEM, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return responder(resposta, url);
}

// Envia um arquivo (backup) com a frase informada no cabeçalho.
export async function enviarArquivo(url, bytes, frase) {
  const resposta = await fetch(`/api${url}`, {
    method: 'POST', credentials: 'same-origin', body: bytes,
    headers: { ...CABECALHO_DE_ORIGEM, 'Content-Type': 'application/octet-stream', 'X-Frase-Backup': encodeURIComponent(frase) },
  });
  return responder(resposta, url);
}

// Baixa um arquivo gerado pelo servidor (backup criptografado).
export async function baixarArquivo(url, corpo, nomePadrao) {
  const resposta = await fetch(`/api${url}`, {
    method: 'POST', credentials: 'same-origin', body: JSON.stringify(corpo),
    headers: { ...CABECALHO_DE_ORIGEM, 'Content-Type': 'application/json' },
  });
  if (!resposta.ok) throw new Error((await resposta.json().catch(() => null))?.erro || 'Erro inesperado.');
  const nome = /filename="([^"]+)"/.exec(resposta.headers.get('Content-Disposition') ?? '')?.[1] ?? nomePadrao;
  const ancora = document.createElement('a');
  ancora.href = URL.createObjectURL(await resposta.blob());
  ancora.download = nome;
  ancora.click();
  URL.revokeObjectURL(ancora.href);
}
