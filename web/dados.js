// Leitura das fontes. Serve ao navegador e ao Node, que grava o resultado em ./cache.
export const PLANILHA = 'https://docs.google.com/spreadsheets/d/1eoCTrwYIsRpacvL3KrcQpR5rwY3pbJ6gEljZdBj_DHs/';
export const ENCORE = 'https://api-v2.encore.moe/api/en/';
const JUNTAS = 3; // leituras simultâneas: o Google limita rajadas

export async function texto(url, valido = () => true) {
  let erro;
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise(r => setTimeout(r, 700 * 2 ** i));
    try {
      const r = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(20000) });
      const t = await r.text();
      if (r.ok && valido(t)) return t;
      erro = new Error(`resposta ${r.status}`);
    } catch (e) { erro = e; }
  }
  throw erro;
}

export const lerAba = (gid, ler = texto) => ler(`${PLANILHA}export?format=csv&gid=${gid}`, t => !t.trimStart().startsWith('<'));

export async function lerAbas(ler = texto) {
  const t = await ler(PLANILHA + 'htmlview', t => t.includes('items.push'));
  return t.match(/items\.push\(\{.*?\}\);/g).join('');
}

export async function lerIndice(blood, ler = texto) {
  const [r, w, e] = await Promise.all(['character', 'weapon', 'echo'].map(p => ler(ENCORE + p, t => t.startsWith('{'))));
  const novo = blood.indice(r, w, e);
  if (!novo) throw new Error('índice vazio');
  return novo;
}

/// Lê tudo de uma vez. Uma aba que falhar entra em `falhas` e não derruba as outras.
/// Devolve { t, indice, abas, csv: { gid: texto }, falhas: [gid] }.
export async function sincronizar(blood, progresso = () => {}, ler = texto) {
  const [indice, abas] = await Promise.all([lerIndice(blood, ler), lerAbas(ler)]);
  const gids = [...blood.lista(indice, abas).matchAll(/data-gid="(\d+)"/g)].map(m => m[1]);
  if (!gids.length) throw new Error('lista vazia');
  const csv = {}, falhas = [], fila = [...gids];
  let feitas = 0;
  progresso(0, gids.length);
  await Promise.all(Array.from({ length: JUNTAS }, async () => {
    for (let gid; (gid = fila.shift());) {
      try { csv[gid] = await lerAba(gid, ler); } catch { falhas.push(gid); }
      progresso(++feitas, gids.length);
    }
  }));
  if (falhas.length === gids.length) throw new Error('nenhuma aba respondeu');
  return { t: Date.now(), indice, abas, csv, falhas };
}
