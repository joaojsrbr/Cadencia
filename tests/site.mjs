// Confere o .wasm compilado pela mesma ponte que o site usa, com um retrato da planilha.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { carregar } from '../web/cadencia.js';

const ler = f => fs.readFileSync(new URL(`dados/${f}`, import.meta.url));
const c = await carregar(fs.readFileSync(new URL('../dist/cadencia.wasm', import.meta.url)));
const indice = c.indice(ler('roles.json'), ler('weapons.json'), ler('echoes.json'));

const lista = c.lista(indice, ler('htmlview.html'));
assert.equal((lista.match(/<a /g) || []).length, 26, 'só abas de personagem entram na lista');
assert.match(lista, /data-tab="XLY".*?Xiangli Yao/);

const hsin = c.pagina(indice, 'Hsin', ler('hsin.csv'), '');
assert.match(hsin, /1\.955\.560/);
assert.match(hsin, /\+281,1%/);
assert.match(hsin, /\+16,3% no passo/);
assert.equal((hsin.match(/<h2>Sequências/g) || []).length, 1, 'a tabela repetida some');
assert.match(c.pagina(indice, 'Hsin', ler('hsin.csv'), 'd=1'), /1\.811\.779<\/strong> de dano/);
assert.doesNotMatch(hsin, /NaN|undefined/);

// Entradas ruins não podem derrubar o módulo.
for (const ruim of ['', '<html>limite</html>', 'a,"b', ',,,\n,,']) assert.equal(c.pagina(indice, 'Hsin', ruim, ''), '');
assert.equal(c.pagina(indice, 'Ninguém', ler('hsin.csv'), ''), '');
c.pagina(indice, 'Hsin', ler('hsin.csv'), 'b1=999;m1=99;r0=99;d=9;k=7;x;=;b=');
for (let i = 0; i < 300; i++) c.pagina(indice, 'Hsin', ler('hsin.csv'), `r1=${i % 6}`);
console.log('ok: site');
