// Run: node --test app/test/
const test = require('node:test'), eq = require('node:assert').strict, fs = require('node:fs'), path = require('node:path');
const C = require('../core.js'), sample = require('../sample.js');
const T = C.real(2026, 12, 22), enc = s => new TextEncoder().encode(s).buffer;
const load = (text, today = T) => { const t = C.readTable(text); return C.buildDonors(t.rows, C.guess(t.header), today); };
const ymd = d => d && `${d.y}-${d.m}-${d.d}`;

test('same numbers as Python on 300 made-up donors', () => {
  const P = JSON.parse(fs.readFileSync(path.join(__dirname, 'parity.json'), 'utf8'));
  const { donors } = load('name,date,amount\n' + P.rows.map(r => r.join(',')).join('\n'));
  const scale = C.scoreAll(donors, T); eq.equal(donors.length, 300); eq.ok(Math.abs(scale - P.median_last) < 1e-9);
  for (const d of donors) { const e = P.expect[d.name]; for (const k of Object.keys(e)) { const v = k in d.f ? d.f[k] : d[k]; eq.ok(Math.abs(v - e[k]) <= 1e-5 * Math.max(1, Math.abs(e[k])), `${d.name} ${k}: ${v} vs ${e[k]}`); } }
});
test('dates', () => {
  for (const [s, o, w] of [['2026-03-05', 'dmy', '2026-3-5'], ['05/03/2026', 'dmy', '2026-3-5'], ['05/03/2026', 'mdy', '2026-5-3'], ['5.3.26', 'dmy', '2026-3-5'], ['12 Mac 2026', 'dmy', '2026-3-12'],
    ['3 Ogos 2025', 'dmy', '2025-8-3'], ['Mar 12, 2026', 'dmy', '2026-3-12'], ['12 марта 2026', 'dmy', '2026-3-12'], ['2026-03-05T10:00:00Z', 'dmy', '2026-3-5'], ['46000', 'dmy', '2025-12-9']]) eq.equal(ymd(C.parseDate(s, o)), w, s);
  for (const s of ['', '31/02/2026', '00/00/0000', 'soon', '2026', null, undefined]) eq.equal(C.parseDate(s, 'dmy'), null, String(s));
  eq.equal(C.dateOrder(['01/02/2026', '03/25/2026']), 'mdy'); eq.equal(C.dateOrder(['25/03/2026']), 'dmy'); eq.equal(C.dateOrder(['01/02/2026']), 'unsure'); eq.equal(C.dateOrder(['2026-01-02']), 'none');
});
test('amounts', () => {
  for (const [s, w] of [['50', 50], ['RM 1,250.00', 1250], ['RM50.50', 50.5], ['1.250,00', 1250], ['50,00', 50], ['1,250', 1250], ['1 250', 1250], ['MYR 30', 30], ['(20.00)', -20], ['-RM 20', -20], ['RM -20', -20], ['0', 0]]) eq.equal(C.parseAmount(s), w, s);
  for (const s of ['', 'free', null]) eq.ok(Number.isNaN(C.parseAmount(s)), String(s));
});
test('separators, quotes, title rows, Malay and Russian headers', () => {
  eq.equal(load('Nama;Tarikh;Jumlah\n"Tan; Mei";05/03/2026;RM 50\n').donors[0].name, 'Tan; Mei');
  eq.equal(load('Имя\tДата\tСумма\nАня\t05.03.2026\t50,00').donors[0].gifts[0].amount, 50);
  eq.equal(load('Shelter report 2026,,\n\nDonor,Date,Amount\nAli,2026-01-05,10').donors[0].name, 'Ali');
  eq.equal(load('sep=;\nName;Date;Amount\n"Say ""Hi""";2026-01-05;10').donors[0].name, 'Say "Hi"');
  eq.equal(C.decode(new Uint8Array([0xff, 0xfe, 0x41, 0]).buffer), 'A');
  eq.throws(() => C.decode(new Uint8Array([0x50, 0x4b, 3, 4]).buffer), /xlsx/);
  eq.equal(C.decode(enc('Имя')), 'Имя');
});
test('header guesses do not mix columns up', () => {
  const g = h => C.guess(h);
  eq.deepEqual(g(['Donor name', 'Email', 'Date', 'Amount (RM)', 'Animal', 'Do not contact']), { name: 0, contact: 1, date: 2, amount: 3, animal: 4, stop: 5 });
  eq.deepEqual(g(['Pet name', 'Donor', 'Donation date', 'Donation']), { name: 1, date: 2, amount: 3, contact: -1, animal: 0, stop: -1 });
  eq.equal(g(['a', 'b']).date, -1);
});
test('bad rows are counted, not guessed', () => {
  const { donors, report: r } = load(['Name,Date,Amount,Do not contact', 'Ali,2026-01-05,10,', 'Ali,2026-01-05,10,', 'Ali,,10,', 'Ali,2026-02-05,free,', 'Ali,2027-02-05,10,', 'Ali,2026-02-06,-10,', ',2026-02-06,10,', ' ali ,2026-03-01,20,yes', 'Bo'].join('\n'));
  eq.equal(donors.length, 1); eq.equal(donors[0].gifts.length, 2); eq.equal(donors[0].stop, true);
  eq.deepEqual(load('Report,,\n\nName,Date,Amount\nAli,,5\n\nBo,x,5').report.examples.map(e => e.line), [4, 6]); // blank and title rows still count
  eq.deepEqual([r.duplicate, r.badDate, r.badAmount, r.future, r.refund, r.noName, r.gifts], [1, 2, 1, 1, 1, 1, 2]);
});
test('people are joined by contact, namesakes stay apart', () => {
  const { donors } = load(['Name,Phone,Date,Amount', 'Siti,012-345 6789,2026-01-05,10', 'Siti Osman,+60 12 345 6789,2026-02-05,10', 'Lim,0111111111,2026-01-05,10', 'Lim,0122222222,2026-01-05,10', 'Zara,0133333333,2026-01-05,10', 'Zara,,2026-02-05,10'].join('\n'));
  eq.equal(donors.length, 4); eq.equal(donors.find(d => d.name === 'Siti').gifts.length, 2); eq.equal(donors.find(d => d.name === 'Zara').gifts.length, 2);
});
test('week list: respects the limit, a rest after a gift, and "do not contact"', () => {
  const { donors, report } = load(sample(new Date(2026, 11, 22))); C.scoreAll(donors, T);
  const w = C.weekList(donors, T, { limit: 200, rest: 3 });
  eq.ok(donors.length >= 988 && donors.length <= 1000); // up to 12 people may lose their only, undated gift
  eq.equal(w.list.length, 200); eq.equal(report.duplicate, 7); eq.ok(report.badDate >= 11 && report.badDate <= 12); eq.ok(report.stopped > 0);
  eq.ok(w.list.every(d => !d.stop && T.n - d.gifts.at(-1).date.n >= 91)); eq.ok(w.list.every((d, i) => !i || w.list[i - 1].worth >= d.worth));
  eq.ok(w.list.every(d => d.chance > 0 && d.chance < 1 && Number.isFinite(d.worth))); eq.equal(C.weekList(donors, T, { limit: 5000 }).list.length, w.free); eq.equal(C.weekList([], T).list.length, 0);
});
test('the expected amount is in the money of the table', () => {
  const { donors } = load(sample(new Date(2026, 11, 22))); const usual = C.scoreAll(donors, T), mid = C.median(donors.map(d => d.amount));
  eq.ok(mid > usual / 2 && mid < usual * 2, `usual gift ${usual}, usual expected amount ${mid}`);
});
test('someone who once gave a lot moves up', () => {
  const [a, b] = load('name,date,amount\nA,1/2/2025,50\nA,1/2/2026,50\nB,1/2/2025,400\nB,1/2/2026,50\nC,1/3/2026,50').donors; C.scoreAll([a, b], T); eq.ok(b.worth > a.worth * 1.5);
});
test('currency does not change the order', () => {
  const text = sample(new Date(2026, 11, 22)), a = load(text).donors, b = load(text).donors; for (const d of b) for (const g of d.gifts) g.amount *= 250;
  C.scoreAll(a, T); C.scoreAll(b, T); eq.deepEqual(C.weekList(a, T).list.map(d => d.key), C.weekList(b, T).list.map(d => d.key));
});
test('news: personal only when the file links the person to the animal', () => {
  const d = { gifts: [{ animal: 'Luna' }, { animal: 'Bruno' }] };
  eq.deepEqual(C.newsFor(d, { luna: 'home' }), { animal: 'Luna', kind: 'home', personal: true });
  eq.equal(C.newsFor({ gifts: [{ animal: '' }] }, { luna: 'home' }).personal, false); eq.equal(C.newsFor(d, {}), null); eq.equal(C.newsFor(d, { luna: '' }), null);
});
test('export is safe to open in a spreadsheet', () => {
  const s = C.toCSV([['=HYPERLINK("x")', '+60 12-345', 'a,b', '-cmd']]); eq.ok(s.includes('"\'=HYPERLINK(""x"")"')); eq.ok(s.includes(',+60 12-345,"a,b",\'-cmd'));
});
test('50,000 gifts in under 3 seconds', () => {
  const t = Date.now(), { donors } = load(sample(new Date(2026, 11, 22), 18000)); C.scoreAll(donors, T); C.weekList(donors, T);
  eq.ok(donors.length >= 17988 && Date.now() - t < 3000, `${donors.length} donors, ${Date.now() - t} ms`);
});
