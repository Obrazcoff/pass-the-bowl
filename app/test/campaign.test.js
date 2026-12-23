// Run: node --test app/test/
const test = require('node:test'), eq = require('node:assert').strict, G = require('../campaign.js');
const T = { y: 2026, m: 12, d: 22 }, base = () => G.clean(G.example()), pet = (c, id) => c.animals.find(a => a.id === id);

test('the story in the video: RM 30 becomes 60 and closes the bill', () => {
  const c = base(), g = G.give(c, 'a1', 30, T);
  eq.deepEqual([g.receipt.match, g.receipt.got, g.receipt.left, g.receipt.spare], [30, 60, 0, 0]); eq.equal(pet(g.campaign, 'a1').raised, 120); eq.equal(g.campaign.sponsor.used, 1890); eq.equal(g.me.month, '2026-12');
  eq.equal(pet(c, 'a1').raised, 60, 'the old object is untouched'); eq.equal(G.give(g.campaign, 'a1', 10, T), null, 'a full bowl takes no more');
});
test('the sponsor pays at most the cap, the budget and the need', () => {
  const c = base(); eq.equal(G.quote(c, 'a4', 200, T).match, 50); eq.equal(G.quote(c, 'a1', 50, T).match, 10); eq.deepEqual([G.quote(c, 'a1', 60, T).match, G.quote(c, 'a1', 60, T).why], [0, 'enough']);
  c.sponsor.used = 4988; eq.equal(G.quote(c, 'a4', 30, T).match, 12); c.sponsor.used = 5000; eq.equal(G.quote(c, 'a4', 30, T).why, 'empty'); c.sponsor.budget = c.sponsor.used = 0; eq.equal(G.quote(c, 'a4', 30, T).why, 'none');
});
test('one doubled gift per person per month', () => {
  const a = G.give(base(), 'a4', 30, T), b = G.give(a.campaign, 'a4', 30, T, a.me); eq.deepEqual([b.receipt.match, b.receipt.why], [0, 'once']);
  eq.equal(G.give(b.campaign, 'a4', 30, { y: 2027, m: 1, d: 1 }, b.me).receipt.match, 30); eq.equal(G.give(b.campaign, 'a4', 30, { y: 2027, m: 12, d: 1 }, b.me).receipt.match, 30);
});
test('a gift above the need: the rest is counted, not lost', () => {
  const g = G.give(base(), 'a3', 100, T); eq.deepEqual([g.receipt.got, g.receipt.spare, g.receipt.match], [35, 65, 0]); eq.equal(g.campaign.spare, 65);
});
test('wrong amounts and animals are refused', () => { for (const v of [0, -5, NaN, Infinity, 'x', '', null, undefined, 0.5, 10001]) eq.equal(G.give(base(), 'a1', v, T), null, String(v)); eq.equal(G.give(base(), 'zz', 10, T), null); });
test('no money appears or disappears in 20,000 random gifts', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 400; run++) {
    let c = base(), me = {}, paid = 0; c.sponsor.budget = Math.round(rnd() * 400); c.sponsor.used = 0; c.sponsor.cap = 1 + Math.round(rnd() * 80); for (const a of c.animals) { a.goal = G.r2(20 + rnd() * 500); a.raised = 0; } c = G.clean(c);
    for (let i = 0; i < 50; i++) {
      if (rnd() < .7) me = {}; const v = G.r2(1 + rnd() * 120), g = G.give(c, 'a' + (1 + Math.floor(rnd() * 4)), v, T, me); if (!g) continue;
      eq.ok(g.receipt.match <= Math.min(v, c.sponsor.cap) + 1e-9); paid = G.r2(paid + v); c = g.campaign; me = g.me;
      eq.ok(c.sponsor.used <= c.sponsor.budget); eq.ok(c.animals.every(a => a.raised <= a.goal));
      eq.ok(Math.abs(c.animals.reduce((t, a) => t + a.raised, 0) + c.spare - paid - c.sponsor.used) < .005, 'gifts + match = animals + spare');
    }
  }
});
test('broken or hostile saved data cannot break the rules', () => {
  for (const bad of [null, 5, 'x', [], {}, { animals: 'no' }, { animals: [null, 3, {}] }, { sponsor: 7 }]) { const c = G.clean(bad); eq.ok(Array.isArray(c.animals) && Array.isArray(c.gifts)); G.suggest(c, 30); }
  const c = G.clean({ animals: [{ id: 'a1', goal: -5, raised: 1e99, photo: 'https://evil.example/x.png', kind: 'dragon', name: 'x'.repeat(999) }, { id: 'a1', goal: 'NaN' }], sponsor: { budget: 100, used: 500, cap: -3 } });
  eq.deepEqual([c.animals[0].goal, c.animals[0].raised, c.animals[0].photo, c.animals[0].kind, c.animals[0].name.length], [1, 1, '', 'other', 40]); eq.notEqual(c.animals[0].id, c.animals[1].id); eq.deepEqual([c.sponsor.used, c.sponsor.cap], [100, 1]);
  eq.equal(G.clean({ animals: [{ photo: 'data:image/svg+xml;base64,AAAA' }] }).animals[0].photo, ''); eq.equal(G.clean({ animals: [{ photo: 'data:image/jpeg;base64,AAAA' }] }).animals[0].photo, 'data:image/jpeg;base64,AAAA');
});
test('amount buttons and the first suggestion', () => {
  eq.deepEqual(G.amounts(50), [25, 50, 100]); eq.deepEqual(G.amounts(30), [15, 30, 60]); eq.deepEqual(G.amounts(null), [15, 30, 60]); eq.deepEqual(G.amounts(5), [5, 10]); eq.deepEqual(G.amounts(10000), [5000, 10000]);
  eq.equal(G.suggest(base(), 30).name, 'Bruno'); eq.equal(G.suggest(base(), 400).name, 'Oyen'); eq.equal(G.suggest(base(), 9000).name, 'Oyen'); const c = base(); for (const a of c.animals) a.raised = a.goal; eq.equal(G.suggest(c, 30), null);
});
test('the link carries no personal data and survives odd input', () => {
  const l = G.link({ animal: 'Si Comot & Co', kind: 'home', amount: 50, lang: 'en' }); eq.deepEqual(G.readLink(l.split('#')[1]), { fund: '', animal: 'Si Comot & Co', kind: 'home', example: false, amount: 50, lang: 'en' });
  eq.deepEqual(G.readLink('#n=X&k=hack&s=-9&l=zz'), { fund: '', animal: '', kind: '', example: false, amount: 5, lang: '' }); eq.deepEqual(G.readLink(''), { fund: '', animal: '', kind: '', example: false, amount: null, lang: '' }); eq.equal(G.readLink('#n=' + 'x'.repeat(500) + '&k=home').animal.length, 40);
});
test('the link can name a shared fundraiser', () => {
  eq.equal(G.readLink(G.link({ fund: 'abc123def456', amount: 30 }).split('#')[1]).fund, 'abc123def456'); eq.equal(G.readLink('#f=../../etc').fund, '');
});
test('shelter edits: one change at a time, and money already counted is kept', () => {
  const c = base(), e = (c, o) => G.edit(c, o), a = (c, id = 'a1') => pet(c, id);
  // The shelter saw 60 and typed 70 while a gift of 30 + 30 arrived: both count.
  const g = G.give(c, 'a4', 30, T).campaign; eq.equal(a(e(g, { do: 'animal', id: 'a4', field: 'raised', value: 650, was: 640 }), 'a4').raised, 710);
  const low = e(c, { do: 'animal', id: 'a1', field: 'goal', value: 50 }); eq.deepEqual([a(low).goal, a(low).raised, low.spare], [50, 50, 10]);
  eq.deepEqual([e(c, { do: 'sponsor', field: 'budget', value: 10 }).sponsor.budget, e(c, { do: 'sponsor', field: 'budget', value: 10 }).sponsor.used], [1860, 1860]);
  eq.equal(e(c, { do: 'sponsor', field: 'cap', value: '25' }).sponsor.cap, 25); eq.equal(e(c, { do: 'shelter', value: 'Paws' }).shelter, 'Paws'); eq.equal(a(e(c, { do: 'animal', id: 'a1', field: 'need', value: 'x-ray' })).need, 'x-ray');
  eq.equal(a(c).raised, 60, 'the old object is untouched');
});
test('a deleted animal\'s number is never given to a new one', () => {
  let c = G.edit(base(), { do: 'add', value: 'Rex' }); eq.equal(c.animals.at(-1).id, 'a5'); c = G.edit(c, { do: 'del', id: 'a5' }); c = G.edit(c, { do: 'add', value: 'Max' }); eq.equal(c.animals.at(-1).id, 'a6');
  for (let i = 0; i < 20; i++) c = G.edit(c, { do: 'add', value: 'n' + i }) || c; eq.equal(c.animals.length, 12);
});
test('nonsense edits change nothing', () => {
  for (const o of [null, 5, {}, { do: 'drop' }, { do: 'animal' }, { do: 'animal', id: 'zz', field: 'name', value: 'x' }, { do: 'animal', id: 'a1', field: 'id', value: 'a9' }, { do: 'animal', id: 'a1', field: '__proto__', value: {} }, { do: 'animal', id: 'a1', field: 'goal', value: '' }, { do: 'animal', id: 'a1', field: 'goal', value: [5] },
    { do: 'animal', id: 'a1', field: 'kind', value: 'dragon' }, { do: 'animal', id: 'a1', field: 'photo', value: 'https://evil.example/x.png' }, { do: 'sponsor', field: 'used', value: 0 }, { do: 'sponsor', field: 'budget', value: 'many' }]) eq.equal(G.edit(base(), o), null, JSON.stringify(o));
});
test('an empty fundraiser and the count of doubled gifts', () => {
  const b = G.clean(G.blank()); eq.deepEqual([b.animals.length, b.sponsor.used, b.sponsor.budget], [0, 0, 0]); eq.equal(G.suggest(b, 30), null);
  let c = base(); for (let i = 0; i < 250; i++) c = G.give(c, 'a4', 1, T)?.campaign || c; eq.equal(c.gifts.length, 200); eq.equal(c.doubled, 250);
});

test('a drawing belongs to the invented example animal, not to its name', () => {
  const c = base(), set = (field, value) => pet(G.edit(c, { do: 'animal', id: 'a1', field, value }), 'a1').photo;
  eq.equal(pet(c, 'a1').photo, 'img/bruno.webp'); eq.equal(set('goal', 300), 'img/bruno.webp'); eq.equal(set('name', 'Bruno'), 'img/bruno.webp');
  eq.equal(set('name', 'Rex'), ''); eq.equal(set('kind', 'cat'), '');
  const own = 'data:image/png;base64,AAAA', mine = G.edit(c, { do: 'animal', id: 'a1', field: 'photo', value: own }); eq.equal(pet(G.edit(mine, { do: 'animal', id: 'a1', field: 'name', value: 'Rex' }), 'a1').photo, own); // the shelter's own photo stays
  for (const bad of ['img/../give.js', 'img/luna.webp', 'https://x.example/img/bruno.webp']) eq.equal(G.clean({ animals: [{ photo: bad }] }).animals[0].photo, '');
  eq.equal(G.readLink(G.link({ animal: 'Luna', kind: 'home', example: true }).split('#')[1]).example, true);
});

test('every drawing the pages ask for exists', () => {
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'img'), need = ['luna-home', 'toby-home', 'mimi-well', 'shelter-desk'];
  for (const a of G.example().animals) for (const end of ['', '-happy', '-s', '-happy-s']) need.push(a.photo.slice(4, -5) + end);
  for (const n of need) { const b = fs.readFileSync(path.join(dir, n + '.webp')); eq.equal(b.toString('latin1', 8, 12), 'WEBP', n); eq.ok(b.length < 2e5, n + ' is too heavy'); }
});
