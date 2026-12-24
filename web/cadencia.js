// Ponte com o WebAssembly gerado pelo Blood: passa textos e recebe HTML pronto.
export async function carregar(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();
  let cap = 1 << 18;
  const chamar = (nome, ...textos) => {
    const ins = textos.map(t => typeof t === 'string' ? enc.encode(t) : t);
    for (;;) {
      const ps = ins.map(b => {
        if (!b.length) return 0;
        const p = x.blood_alloc(b.length, 16) >>> 0;
        if (!p) throw new Error('memória insuficiente');
        new Uint8Array(x.memory.buffer).set(b, p);
        return p;
      });
      const out = x.blood_alloc(cap, 16) >>> 0;
      if (!out) throw new Error('memória insuficiente');
      const n = x[nome](...ins.flatMap((b, i) => [ps[i], b.length]), out, cap) >>> 0;
      const texto = n <= cap ? dec.decode(new Uint8Array(x.memory.buffer, out, n)) : null;
      ps.forEach((p, i) => p && x.blood_free(p, ins[i].length));
      x.blood_free(out, cap);
      if (texto !== null) return texto;
      cap = n + (n >> 2);
    }
  };
  return {
    indice: (roles, weapons, echoes) => chamar('cad_atlas', roles, weapons, echoes),
    lista: (indice, html) => chamar('cad_roster', indice, html),
    pagina: (indice, aba, csv, escolhas) => chamar('cad_page', indice, aba, csv, escolhas),
  };
}
