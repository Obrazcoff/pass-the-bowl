// A QR code for a short link, drawn as SVG without a library.
// Byte mode, error level L, versions 1-5: one block, up to 106 characters. Longer text gives null.
(function (g) {
  'use strict';
  const DATA = [0, 19, 34, 55, 80, 108], ECC = [0, 7, 10, 15, 20, 26], EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
  function check(data, n) { // Reed-Solomon check bytes
    let p = [1]; for (let i = 0; i < n; i++) { const q = Array(p.length + 1).fill(0); p.forEach((c, j) => { q[j] ^= c; q[j + 1] ^= mul(c, EXP[i]); }); p = q; }
    const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const k = r[i]; if (k) p.forEach((c, j) => { r[i + j] ^= mul(c, k); }); }
    return r.slice(data.length);
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  function build(words, v, mask) {
    const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(false)), fixed = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, on) => { m[y][x] = !!on; fixed[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && y >= 0 && x < n && y < n) set(x, y, d !== 2 && d !== 4); }
    if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    let rem = 8 | mask; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537); const f = ((8 | mask) << 10 | rem) ^ 0x5412, bit = i => f >> i & 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, true);
    let i = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = r - j, y = (r + 1 & 2) === 0 ? n - 1 - k : k; if (fixed[y][x]) continue; m[y][x] = ((i < words.length * 8 ? words[i >> 3] >> 7 - (i & 7) & 1 : 0) === 1) !== (MASKS[mask](x, y) === 0); i++; } }
    return m;
  }
  function cost(m) { // the standard's rules for a pattern that cameras read easily
    const n = m.length; let s = 0, dark = 0;
    for (const rows of [m, m[0].map((_, x) => m.map(r => r[x]))]) for (const r of rows) {
      for (let i = 0, run = 1; i < n; i++, run++) if (i + 1 === n || r[i] !== r[i + 1]) { if (run > 4) s += run - 2; run = 0; }
      const t = r.map(v => v ? 1 : 0).join(''); for (const p of ['10111010000', '00001011101']) for (let k = t.indexOf(p); k >= 0; k = t.indexOf(p, k + 1)) s += 40;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3; }
    return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  }
  function matrix(text, mask) {
    const b = [...new TextEncoder().encode(text)], v = DATA.findIndex((d, i) => i && b.length + 2 <= d); if (v < 0) return null;
    const bits = '0100' + b.length.toString(2).padStart(8, '0') + b.map(c => c.toString(2).padStart(8, '0')).join('') + '0000';
    const d = bits.match(/.{8}/g).map(s => parseInt(s, 2)); for (let i = 0; d.length < DATA[v]; i++) d.push(i % 2 ? 17 : 236);
    const all = [...d, ...check(d, ECC[v])]; if (mask !== undefined) return build(all, v, mask);
    return MASKS.map((_, k) => build(all, v, k)).map(m => [cost(m), m]).reduce((a, c) => c[0] < a[0] ? c : a)[1];
  }
  function svg(text, label) {
    const m = matrix(text); if (!m) return ''; const n = m.length + 8;
    return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${m.map((r, y) => r.map((on, x) => on ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
  }
  g.QR = { matrix, svg };
})(typeof window !== 'undefined' ? window : globalThis);
