import { sincronizarCache } from './cache.mjs';

try {
  const d = await sincronizarCache();
  console.log(`ok: ${Object.keys(d.csv).length} abas em ./cache`);
  if (d.falhas.length) console.warn(`sem resposta, leitura anterior mantida: ${d.falhas.join(', ')}`);
} catch (e) {
  console.error(`erro: ${e.message}`);
  process.exitCode = 1;
}
