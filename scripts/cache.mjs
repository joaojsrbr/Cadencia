// Grava a sincronização em ./cache e copia para dist/cache, de onde o site lê.
//   cache/meta.json       índice, lista de abas e a hora em que cada aba foi lida
//   cache/abas/<gid>.csv  uma aba da planilha por arquivo
import fs from 'node:fs';
import path from 'node:path';
import { carregar } from '../web/cadencia.js';
import { sincronizar } from '../web/dados.js';

export const RAIZ = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(RAIZ, 'cache'), DIST = path.join(RAIZ, 'dist');

export function gravar(dados, pasta = CACHE) {
  const abas = path.join(pasta, 'abas'), arquivoMeta = path.join(pasta, 'meta.json');
  fs.mkdirSync(abas, { recursive: true });
  let antes = {};
  try { antes = JSON.parse(fs.readFileSync(arquivoMeta, 'utf8')).lidas; } catch {}
  const lidas = {};
  for (const [gid, csv] of Object.entries(dados.csv)) {
    fs.writeFileSync(path.join(abas, `${gid}.csv`), csv);
    lidas[gid] = dados.t;
  }
  // Aba que falhou mantém a leitura anterior; aba que saiu da planilha sai do cache.
  for (const gid of dados.falhas) if (antes[gid]) lidas[gid] = antes[gid];
  for (const f of fs.readdirSync(abas)) if (/^\d+\.csv$/.test(f) && !lidas[f.slice(0, -4)]) fs.rmSync(path.join(abas, f));
  fs.writeFileSync(arquivoMeta, JSON.stringify({ t: dados.t, indice: dados.indice, abas: dados.abas, lidas }));
}

export function publicar() {
  if (!fs.existsSync(path.join(CACHE, 'meta.json')) || !fs.existsSync(DIST)) return;
  fs.rmSync(path.join(DIST, 'cache'), { recursive: true, force: true });
  fs.cpSync(CACHE, path.join(DIST, 'cache'), { recursive: true });
}

let emCurso = null; // dois cliques seguidos dividem a mesma leitura
export function sincronizarCache(progresso) {
  return emCurso ??= (async () => {
    const wasm = path.join(DIST, 'cadencia.wasm');
    if (!fs.existsSync(wasm)) throw new Error('falta dist/cadencia.wasm: rode npm run build');
    const dados = await sincronizar(await carregar(fs.readFileSync(wasm)), progresso);
    gravar(dados);
    publicar();
    return dados;
  })().finally(() => { emCurso = null; });
}
