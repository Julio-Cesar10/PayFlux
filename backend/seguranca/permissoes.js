// Restringe a pasta de dados ao usuário atual do sistema operacional (banco não fica aberto a outros usuários).
import { execFileSync } from 'node:child_process';
import { chmodSync } from 'node:fs';

export function restringirAoUsuarioAtual(pasta) {
  try {
    if (process.platform === 'win32') {
      const usuario = process.env.USERNAME;
      if (usuario) execFileSync('icacls', [pasta, '/inheritance:r', '/grant:r', `${usuario}:(OI)(CI)F`], { stdio: 'ignore' });
    } else {
      chmodSync(pasta, 0o700);
    }
  } catch {
    console.warn('Aviso: não foi possível restringir as permissões da pasta de dados.');
  }
}
