// Checa, testa, compila o Blood para WebAssembly e monta o site em dist/.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, publicar } from './cache.mjs';

// No Windows, acha o Blood e o LLVM mesmo que o terminal seja anterior à instalação.
const env = { ...process.env };
if (process.platform === 'win32') {
  const chave = Object.keys(env).find(k => k.toLowerCase() === 'path') ?? 'Path';
  env[chave] = [env[chave], path.join(env.LOCALAPPDATA ?? '', 'Programs/Blood/bin'), path.join(env.ProgramFiles ?? '', 'LLVM/bin')].join(';');
}
function rodar(cmd, ...args) {
  const r = spawnSync(cmd, args, { cwd: RAIZ, env, stdio: 'inherit' });
  if (r.error) console.error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) process.exit(r.status || 1);
}

const dist = path.join(RAIZ, 'dist');
rodar('blood', 'pkg', 'fetch');
rodar('blood', 'check');
rodar('blood', 'test');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(RAIZ, 'web'), dist, { recursive: true });
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
rodar('blood', 'build', 'cad', '--cdylib', '--target', 'wasm32-unknown-unknown', '-o', 'dist/cadencia.wasm');
rodar(process.execPath, 'tests/site.mjs');
rodar(process.execPath, 'tests/cache.mjs');
publicar();
console.log('Pronto em dist/. Para abrir: npm run servir');
