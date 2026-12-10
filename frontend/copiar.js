import { cpSync } from 'node:fs';
cpSync('frontend/src/index.html', 'frontend/dist/index.html');
for (const f of ['logo.png', 'icone.png']) cpSync(`frontend/public/${f}`, `frontend/dist/${f}`);
