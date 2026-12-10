// Modo desenvolvimento: recompila a interface a cada alteração em frontend/src e inicia o servidor.
import * as esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(raiz);
mkdirSync('frontend/dist', { recursive: true });
const copiar = { name: 'copiar', setup: (b) => b.onEnd(() => { cpSync('frontend/src/index.html', 'frontend/dist/index.html'); for (const f of ['logo.png', 'icone.png']) cpSync(`frontend/public/${f}`, `frontend/dist/${f}`); console.log('Interface recompilada. Atualize a página (F5).'); }) };
const ctx = await esbuild.context({
  absWorkingDir: raiz, entryPoints: ['frontend/src/main.jsx'], bundle: true, outfile: 'frontend/dist/app.js', jsx: 'automatic', sourcemap: true,
  define: { 'process.env.NODE_ENV': '"development"' }, plugins: [copiar], logLevel: 'warning',
});
await ctx.watch();
const srv = spawn('node', ['--disable-warning=ExperimentalWarning', 'backend/servidor.js'], { stdio: 'inherit', env: { ...process.env, PAYFLUX_DEV: '1' } });
process.on('SIGINT', () => { srv.kill(); process.exit(); });
