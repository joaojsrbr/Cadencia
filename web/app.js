import { carregar } from './cadencia.js';
import { PLANILHA, ENCORE, texto, lerAba, lerAbas, lerIndice, sincronizar } from './dados.js';

const VERSAO = 'v1';                 // muda quando o formato do cache mudar
const CICLO = 5 * 60 * 1000;         // relê a planilha a cada 5 minutos
const DIA = 24 * 60 * 60 * 1000;

const $ = id => document.getElementById(id);
const main = $('conteudo'), lista = $('lista'), estado = $('estado');
let blood, indice, atual = null, csv = '', escolhas = {}, elemento = '', pedido = 0, lidoEm = 0, meta = null, sincronizando = false;

// ── Cache local: só acelera a abertura, nunca é obrigatório ──
const guardar = (k, v, t = Date.now()) => { try { localStorage.setItem(`cad:${VERSAO}:${k}`, JSON.stringify({ t, v })); } catch {} };
const lembrar = k => { try { return JSON.parse(localStorage.getItem(`cad:${VERSAO}:${k}`)); } catch { return null; } };

const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dizer = t => { if (estado.textContent !== t) estado.textContent = t; };

// ── Índice de nomes e ícones ──
async function montarIndice() {
  const novo = await lerIndice(blood);
  guardar('indice', novo);
  return novo;
}

// ── Pasta cache/ publicada com o site: vale quando for mais nova que a do navegador ──
async function lerCache() {
  try {
    const r = await fetch('cache/meta.json', { cache: 'no-cache' });
    if (!r.ok) return;
    meta = await r.json();
    for (const k of ['indice', 'abas']) if (meta[k] && meta.t > (lembrar(k)?.t || 0)) guardar(k, meta[k], meta.t);
  } catch {}
}
async function lembrarAba(gid) {
  const salvo = lembrar('aba:' + gid), t = meta?.lidas?.[gid] || 0;
  if (t <= (salvo?.t || 0)) return salvo;
  try {
    const r = await fetch(`cache/abas/${gid}.csv`, { cache: 'no-cache' });
    if (!r.ok) return salvo;
    const v = await r.text();
    guardar('aba:' + gid, v, t);
    return { t, v };
  } catch { return salvo; }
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
  seguir();
  esticar();
}
function trocar(velho, novo) {
  const a = [...velho.children], b = [...novo.children];
  if (a.length !== b.length || a.some((x, i) => x.id !== b[i].id)) { velho.replaceChildren(...b); arte(); return; }
  b.forEach((x, i) => {
    if (x.id === 'comparacoes' || x.id === 'topo') return trocar(a[i], x);
    if (a[i].dataset.html !== x.outerHTML && a[i].outerHTML !== x.outerHTML && x.id !== 'nome' && x.id !== 'disco') a[i].replaceWith(x);
  });
}

// ── O nome ocupa a largura toda: primeiro muda a largura das letras, depois o tamanho ──
function esticar() {
  const h = main.querySelector('.hero h1');
  if (!h) return;
  h.style.fontSize = '';
  const cabe = h.parentElement.clientWidth, base = parseFloat(getComputedStyle(h).fontSize);
  // Letras estreitas não aguentam o espaçamento apertado das largas.
  const medir = l => { h.style.fontStretch = `${l}%`; h.style.letterSpacing = l < 90 ? '0' : ''; return h.scrollWidth; };
  // Em tela estreita, um nome composto ocupa uma linha por palavra.
  const quebra = cabe < 640 && h.textContent.includes(' ');
  h.style.whiteSpace = quebra ? 'normal' : '';
  h.style.width = quebra ? 'min-content' : 'max-content';
  let min = 50, max = 150;
  for (let i = 0; i < 7; i++) { const m = (min + max) / 2; if (medir(m) > cabe) max = m; else min = m; }
  h.style.fontSize = `${Math.min(base * 1.5, base * cabe / medir(min) * .995)}px`;
}
addEventListener('resize', () => requestAnimationFrame(esticar));
document.fonts.addEventListener('loadingdone', esticar);

// ── Atalhos de seção: marca a que está na tela ──
let secoes = [];
function seguir() {
  secoes = [...main.querySelectorAll('.sections [data-go]')].map(b => [b, $(b.dataset.go)]);
  marcarSecao();
}
function marcarSecao() {
  if (!secoes.length) return;
  const fim = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  // A ordem na tela pode diferir da ordem dos atalhos, então vale a última seção que passou do topo.
  const passou = secoes.filter(([, s]) => s.getBoundingClientRect().top < 140).sort((a, b) => a[1].getBoundingClientRect().top - b[1].getBoundingClientRect().top);
  const ativa = (fim && scrollY > 0 ? secoes.at(-1) : passou.find(x => x[1].getBoundingClientRect().top === passou.at(-1)[1].getBoundingClientRect().top))?.[0];
  for (const [b] of secoes) {
    if (b === ativa) {
      if (b.hasAttribute('aria-current')) continue;
      b.setAttribute('aria-current', 'true');
      const n = b.parentElement;
      n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2;
    } else b.removeAttribute('aria-current');
  }
}
addEventListener('scroll', () => requestAnimationFrame(marcarSecao), { passive: true });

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
  main.replaceChildren();
  const { gid: aberta } = atual;
  csv = '';
  lidoEm = 0;
  pedido++;
  const salvo = await lembrarAba(aberta);
  if (atual.gid !== aberta) return;
  csv = salvo?.v || '';
  lidoEm = salvo?.t || 0;
  if (csv) desenhar(); else main.innerHTML = '<section class="message loading"><p>Lendo os cálculos…</p></section>';
  await atualizar();
}

async function atualizar() {
  if (!atual || sincronizando) return;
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

// ── Sincronizar: relê todas as abas. Com npm run servir, o servidor também grava em ./cache ──
async function lerTudo() {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    dizer('Sincronizando a pasta cache…');
    const r = await fetch('api/sincronizar', { method: 'POST' }).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 502) throw new Error(await r.text());
  }
  return sincronizar(blood, (n, total) => dizer(`Sincronizando ${n} de ${total} abas…`));
}
async function sincronizarTudo() {
  if (sincronizando) return;
  const botao = $('sincronizar');
  sincronizando = true;
  botao.disabled = true;
  pedido++;
  try {
    dizer('Sincronizando…');
    blood ??= await carregar(await (await fetch('cadencia.wasm')).arrayBuffer());
    const d = await lerTudo();
    guardar('indice', d.indice, d.t);
    guardar('abas', d.abas, d.t);
    for (const [gid, v] of Object.entries(d.csv)) guardar('aba:' + gid, v, d.t);
    indice = d.indice;
    mostrarLista(d.abas);
    if (!atual) await abrir();
    else if (d.csv[atual.gid] !== undefined) {
      csv = d.csv[atual.gid];
      lidoEm = d.t;
      desenhar();
    }
    const n = Object.keys(d.csv).length;
    dizer(d.falhas.length
      ? `${n} abas sincronizadas às ${hora(d.t)}. ${d.falhas.length} sem resposta, com a leitura anterior`
      : `${n} abas sincronizadas às ${hora(d.t)}`);
  } catch {
    dizer('A sincronização falhou. Os dados anteriores continuam valendo. Tente de novo em um minuto');
    if (!atual) falhou();
  } finally {
    sincronizando = false;
    botao.disabled = false;
  }
}

// ── Interação ──
main.addEventListener('click', e => {
  const ir = e.target.closest('[data-go]');
  if (ir) return $(ir.dataset.go).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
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
$('sincronizar').addEventListener('click', sincronizarTudo);
addEventListener('hashchange', abrir);
setInterval(() => { if (!document.hidden) atualizar(); }, CICLO);
document.addEventListener('visibilitychange', () => { if (!document.hidden && atual && Date.now() - lidoEm > CICLO) atualizar(); });
// Ícone que o Encore não tiver some sem deixar a moldura quebrada.
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('broken'); }, true);

async function iniciar() {
  try {
    blood ??= await carregar(await (await fetch('cadencia.wasm')).arrayBuffer());
    await lerCache();
    const guardado = lembrar('indice');
    const renovar = !guardado || Date.now() - guardado.t > DIA;
    indice = guardado?.v || await montarIndice();
    const abas = lembrar('abas')?.v;
    const novas = lerAbas();
    if (abas) { mostrarLista(abas); abrir(); }
    novas.then(t => {
      guardar('abas', t);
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
