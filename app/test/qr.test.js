// The square a phone reads. The expected prints come from code that matched the Python library "qrcode" on 80 texts out of 80.
const test = require('node:test'), assert = require('node:assert'), crypto = require('node:crypto');
require('../qr.js'); const { QR } = globalThis;
const print = m => m.map(r => r.map(v => v ? 1 : 0).join('')).join('\n');
test('a donor link becomes a square with three corner marks', () => {
  const m = QR.matrix('https://bowl.nova01.click/give.html#f=p7i64p5lmdh3'), n = m.length;
  assert.equal((n - 17) % 4, 0); assert.ok(m.every(r => r.length === n));
  for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
    const ring = Math.max(Math.abs(i - 3), Math.abs(j - 3)); assert.equal(!!m[y + i][x + j], ring !== 2, `corner ${y},${x} at ${i},${j}`);
  }
  assert.equal(crypto.createHash('sha256').update(print(m)).digest('hex').slice(0, 16), '4c35247d3c1cb6fb');
});
test('the picture has a name for screen readers, and a text that is too long gives no picture', () => {
  assert.match(QR.svg('https://bowl.nova01.click/', 'Ссылка'), /^<svg[^>]*aria-label="Ссылка"/); assert.equal(QR.svg('x'.repeat(300), 'x'), '');
});
