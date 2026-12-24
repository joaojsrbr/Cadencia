// Confere a sincronização sem rede: falha parcial, falha total e gravação em disco.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { carregar } from '../web/cadencia.js';
import { sincronizar } from '../web/dados.js';
import { gravar } from '../scripts/cache.mjs';

const ler = f => fs.readFileSync(new URL(`dados/${f}`, import.meta.url), 'utf8');
const blood = await carregar(fs.readFileSync(new URL('../dist/cadencia.wasm', import.meta.url)));
const HSIN = '545700642';
const fonte = (falha, versao) => async url => {
  if (url.endsWith('/character')) return ler('roles.json');
  if (url.endsWith('/weapon')) return ler('weapons.json');
  if (url.endsWith('/echo')) return ler('echoes.json');
  if (url.endsWith('/htmlview')) return ler('htmlview.html');
  const gid = url.split('gid=')[1];
  if (falha(gid)) throw new Error('limite');
  return `${versao},${gid}`;
};

const passos = [];
const um = await sincronizar(blood, (n, total) => passos.push([n, total]), fonte(() => false, 'v1'));
assert.equal(Object.keys(um.csv).length, 26);
assert.deepEqual(passos.at(-1), [26, 26]);
assert.equal(blood.lista(um.indice, um.abas), blood.lista(um.indice, ler('htmlview.html')), 'a lista reduzida vale pela página inteira');

const dois = { ...await sincronizar(blood, undefined, fonte(g => g === HSIN, 'v2')), t: um.t + 1000 };
assert.deepEqual(dois.falhas, [HSIN]);
await assert.rejects(sincronizar(blood, undefined, fonte(() => true, 'v3')), /nenhuma aba/);

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'cadencia-'));
try {
  gravar(um, pasta);
  fs.writeFileSync(path.join(pasta, 'abas', '999.csv'), 'aba removida');
  gravar(dois, pasta);
  const meta = JSON.parse(fs.readFileSync(path.join(pasta, 'meta.json'), 'utf8'));
  const outra = Object.keys(dois.csv)[0];
  assert.equal(fs.readFileSync(path.join(pasta, 'abas', `${HSIN}.csv`), 'utf8'), `v1,${HSIN}`, 'aba que falhou mantém a leitura anterior');
  assert.equal(meta.lidas[HSIN], um.t);
  assert.equal(fs.readFileSync(path.join(pasta, 'abas', `${outra}.csv`), 'utf8'), `v2,${outra}`);
  assert.equal(meta.lidas[outra], dois.t);
  assert.equal(fs.existsSync(path.join(pasta, 'abas', '999.csv')), false);
} finally { fs.rmSync(pasta, { recursive: true, force: true }); }
console.log('ok: cache');
