// Servidor local: entrega dist/ e atualiza ./cache quando o botão Sincronizar pede.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, sincronizarCache } from './cache.mjs';

const DIST = path.join(RAIZ, 'dist'), PORTA = Number(process.env.PORT) || 8000;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
};

http.createServer(async (req, res) => {
  const responder = (n, tipo, corpo) => res.writeHead(n, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' }).end(corpo);
  let rota;
  try { rota = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch { return responder(400, 'text/plain', 'pedido inválido'); }

  if (rota === '/api/sincronizar') {
    // Só a própria página pode pedir: outros sites abertos no navegador não disparam leituras.
    if (req.method !== 'POST' || req.headers.origin !== `http://${req.headers.host}`) return responder(403, 'text/plain', 'recusado');
    try { return responder(200, TIPOS['.json'], JSON.stringify(await sincronizarCache())); }
    catch (e) { console.error(e.message); return responder(502, 'text/plain; charset=utf-8', e.message); }
  }

  const arquivo = path.join(DIST, rota.endsWith('/') ? rota + 'index.html' : rota);
  if (!arquivo.startsWith(DIST + path.sep)) return responder(403, 'text/plain', 'recusado');
  fs.readFile(arquivo, (e, corpo) => e
    ? responder(404, 'text/plain', 'não encontrado')
    : responder(200, TIPOS[path.extname(arquivo)] ?? 'application/octet-stream', corpo));
}).listen(PORTA, '127.0.0.1', () => {
  console.log(`http://localhost:${PORTA}`);
  if (!fs.existsSync(path.join(RAIZ, 'cache', 'meta.json'))) {
    console.log('Primeira leitura da planilha…');
    sincronizarCache().then(d => console.log(`ok: ${Object.keys(d.csv).length} abas em ./cache`), e => console.error(`erro: ${e.message}`));
  }
});
