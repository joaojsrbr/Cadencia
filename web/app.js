import { carregar } from './cadencia.js';

const PLANILHA = 'https://docs.google.com/spreadsheets/d/1eoCTrwYIsRpacvL3KrcQpR5rwY3pbJ6gEljZdBj_DHs/';
const ENCORE = 'https://api-v2.encore.moe/api/en/';
const VERSAO = 'v1';                 // muda quando o formato do cache mudar
const CICLO = 5 * 60 * 1000;         // relê a planilha a cada 5 minutos
const DIA = 24 * 60 * 60 * 1000;

const $ = id => document.getElementById(id);
const main = $('conteudo'), lista = $('lista'), estado = $('estado');
let blood, indice, atual = null, csv = '', escolhas = {}, elemento = '', pedido = 0, lidoEm = 0;

// ── Cache local: só acelera a abertura, nunca é obrigatório ──
const guardar = (k, v) => { try { localStorage.setItem(`cad:${VERSAO}:${k}`, JSON.stringify({ t: Date.now(), v })); } catch {} };
const lembrar = k => { try { return JSON.parse(localStorage.getItem(`cad:${VERSAO}:${k}`)); } catch { return null; } };

// ── Rede: o Google limita rajadas, então há nova tentativa com espera ──
async function texto(url, valido = () => true) {
  let erro;
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise(r => setTimeout(r, 700 * 2 ** i));
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      const t = await r.text();
      if (r.ok && valido(t)) return t;
      erro = new Error(`resposta ${r.status}`);
    } catch (e) { erro = e; }
  }
  throw erro;
}
const lerAba = gid => texto(`${PLANILHA}export?format=csv&gid=${gid}`, t => !t.trimStart().startsWith('<'));
const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dizer = t => { if (estado.textContent !== t) estado.textContent = t; };

// ── Índice de nomes e ícones ──
async function montarIndice() {
  const [r, w, e] = await Promise.all(['character', 'weapon', 'echo'].map(p => texto(ENCORE + p, t => t.startsWith('{'))));
  const novo = blood.indice(r, w, e);
  if (novo) guardar('indice', novo);
  return novo;
}

// ── Lista lateral ──
function mostrarLista(html) {
  const novo = blood.lista(indice, html);
  if (!novo) throw new Error('lista vazia');
  if (novo === lista.dataset.html) return;
  lista.dataset.html = novo;
  lista.innerHTML = novo;
  const els = [...new Set([...lista.children].map(a => a.dataset.element))].sort();
  $('elementos').innerHTML = els.map(e => `<button data-el="${e}" aria-pressed="${e === elemento}" aria-label="${e}" title="${e}"><img alt="" width="22" height="22" src="${iconeElemento(e)}"></button>`).join('');
  filtrar();
  marcar();
}
const iconeElemento = e => (indice.split('\n').find(l => l.startsWith('R\t') && l.split('\t')[3] === e) || '').split('\t')[4] || '';
const simples = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filtrar() {
  const q = simples($('busca').value.trim());
  let n = 0;
  for (const a of lista.children) {
    const ok = (!elemento || a.dataset.element === elemento) && (!q || simples(a.textContent + ' ' + a.dataset.tab).includes(q));
    a.hidden = !ok;
    n += ok;
  }
  $('vazio').hidden = n > 0;
}
function marcar() {
  for (const a of lista.children) {
    if (a.dataset.gid === atual?.gid) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

// ── Página: o Blood devolve o HTML; só trocamos as seções que mudaram ──
function desenhar() {
  const html = blood.pagina(indice, atual.tab, csv, Object.entries(escolhas).map(([k, v]) => `${k}=${v}`).join(';'));
  if (!html) {
    main.innerHTML = '<section class="message"><h2>Esta aba ainda não tem tabelas de cálculo</h2><p>Escolha outro personagem ou abra a planilha pelo link no rodapé.</p></section>';
    return;
  }
  const foco = document.activeElement, id = foco?.id, alvo = foco?.dataset?.set;
  const t = document.createElement('template');
  t.innerHTML = html;
  trocar(main, t.content);
  if (foco && !foco.isConnected) {
    const volta = (id && $(id)) || (alvo && main.querySelector(`[data-set="${alvo}"]`));
    volta?.focus({ preventScroll: true });
  }
}
function trocar(velho, novo) {
  const a = [...velho.children], b = [...novo.children];
  if (a.length !== b.length || a.some((x, i) => x.id !== b[i].id)) { velho.replaceChildren(...b); arte(); return; }
  b.forEach((x, i) => {
    if (x.id === 'comparacoes') return trocar(a[i], x);
    if (a[i].dataset.html !== x.outerHTML && a[i].outerHTML !== x.outerHTML && x.id !== 'topo') a[i].replaceWith(x);
  });
}

// ── Arte grande do personagem (o endereço só existe na ficha completa) ──
async function arte() {
  const img = main.querySelector('[data-art]');
  if (!img) return;
  const id = img.dataset.art;
  let url = lembrar('arte:' + id)?.v;
  if (!url) {
    try {
      url = ((await texto(ENCORE + 'character/' + id)).match(/https:[^"]+\/IconRolePile\/[^"]+?\.webp/) || [])[0];
      if (url) guardar('arte:' + id, url);
    } catch { return; }
  }
  if (!url) return;
  const nova = new Image();
  nova.src = url;
  try { await nova.decode(); } catch { return; }
  if (img.isConnected) { img.src = url; img.classList.add('full'); }
}

// ── Endereço: #gid/b2=1;d=1 (dá para compartilhar as escolhas) ──
function lerEndereco() {
  const [gid, resto = ''] = decodeURIComponent(location.hash.slice(1)).split('/');
  const esc = {};
  for (const p of resto.split(';')) if (/^[a-z]\d*=\d+$/.test(p)) { const [k, v] = p.split('='); esc[k] = v; }
  return { gid, esc };
}
function gravarEndereco() {
  const r = Object.entries(escolhas).map(([k, v]) => `${k}=${v}`).join(';');
  history.replaceState(null, '', `#${atual.gid}${r ? '/' + r : ''}`);
}

async function abrir() {
  const { gid, esc } = lerEndereco();
  const a = [...lista.children].find(x => x.dataset.gid === gid) || lista.firstElementChild;
  if (!a) return;
  const mudou = atual?.gid !== a.dataset.gid;
  atual = { gid: a.dataset.gid, tab: a.dataset.tab, nome: a.querySelector('span').firstChild.textContent };
  escolhas = esc;
  document.body.dataset.element = a.dataset.element;
  document.title = `${atual.nome} | Cadência`;
  $('fonte').href = `${PLANILHA}edit?gid=${atual.gid}#gid=${atual.gid}`;
  marcar();
  a.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (!mudou) return desenhar();
  scrollTo(0, 0);
  const salvo = lembrar('aba:' + atual.gid);
  csv = salvo?.v || '';
  lidoEm = salvo?.t || 0;
  if (csv) desenhar(); else main.innerHTML = '<section class="message loading"><p>Lendo os cálculos…</p></section>';
  await atualizar();
}

async function atualizar() {
  if (!atual) return;
  const meu = ++pedido, gid = atual.gid;
  dizer('Lendo a planilha…');
  try {
    const novo = await lerAba(gid);
    if (meu !== pedido) return;
    const primeira = !csv, mudou = novo !== csv;
    lidoEm = Date.now();
    guardar('aba:' + gid, novo);
    if (mudou) { csv = novo; desenhar(); }
    dizer(mudou && !primeira ? `A planilha mudou. Números novos às ${hora(lidoEm)}` : `Igual à planilha às ${hora(lidoEm)}`);
  } catch {
    if (meu !== pedido) return;
    if (csv) dizer(`Sem resposta da planilha. Mostrando a leitura de ${new Date(lidoEm).toLocaleDateString('pt-BR')} às ${hora(lidoEm)}`);
    else {
      dizer('Sem resposta da planilha');
      main.innerHTML = '<section class="message"><h2>A planilha não respondeu</h2><p>O Google limita muitas leituras seguidas. Espere um minuto e use o botão Atualizar.</p></section>';
    }
  }
}

// ── Interação ──
main.addEventListener('click', e => {
  const b = e.target.closest('[data-set],[data-reset]');
  if (!b) return;
  if (b.dataset.reset) { for (const k of Object.keys(escolhas)) if (k.startsWith(b.dataset.reset)) delete escolhas[k]; }
  else { const [k, v] = b.dataset.set.split('='); escolhas[k] = v; }
  gravarEndereco();
  desenhar();
});
for (const [ev, on] of [['pointerover', true], ['pointerout', false]]) {
  main.addEventListener(ev, e => {
    const b = e.target.closest('[data-band]');
    if (!b) return;
    const s = b.closest('section');
    s.classList.toggle('focus', on);
    s.querySelectorAll(`[data-band="${b.dataset.band}"]`).forEach(x => x.classList.toggle('on', on));
  });
}
$('elementos').addEventListener('click', e => {
  const b = e.target.closest('[data-el]');
  if (!b) return;
  elemento = elemento === b.dataset.el ? '' : b.dataset.el;
  for (const x of $('elementos').children) x.setAttribute('aria-pressed', x.dataset.el === elemento);
  filtrar();
});
$('busca').addEventListener('input', filtrar);
$('busca').addEventListener('keydown', e => {
  if (e.key === 'Enter') { const a = [...lista.children].find(x => !x.hidden); if (a) location.hash = a.dataset.gid; }
});
$('atualizar').addEventListener('click', () => atual ? atualizar() : iniciar());
addEventListener('hashchange', abrir);
setInterval(() => { if (!document.hidden) atualizar(); }, CICLO);
document.addEventListener('visibilitychange', () => { if (!document.hidden && atual && Date.now() - lidoEm > CICLO) atualizar(); });
// Ícone que o Encore não tiver some sem deixar a moldura quebrada.
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);

async function iniciar() {
  try {
    blood ??= await carregar(await (await fetch('cadencia.wasm')).arrayBuffer());
    const guardado = lembrar('indice');
    const renovar = !guardado || Date.now() - guardado.t > DIA;
    indice = guardado?.v || await montarIndice();
    const abas = lembrar('abas')?.v;
    const lerAbas = texto(PLANILHA + 'htmlview', t => t.includes('items.push'));
    if (abas) { mostrarLista(abas); abrir(); }
    lerAbas.then(t => {
      guardar('abas', t.match(/items\.push\(\{.*?\}\);/g).join(''));
      mostrarLista(t);
      if (!atual) abrir();
    }).catch(() => { if (!atual) falhou(); });
    if (guardado && renovar) montarIndice().then(i => { if (i && i !== indice) { indice = i; if (csv) desenhar(); } }).catch(() => {});
  } catch { falhou(); }
}
function falhou() {
  dizer('Sem conexão com as fontes');
  main.innerHTML = '<section class="message"><h2>Não deu para abrir os dados</h2><p>Confira a internet e use o botão Atualizar. Bloqueadores de anúncios podem barrar docs.google.com ou api-v2.encore.moe.</p></section>';
}
iniciar();
