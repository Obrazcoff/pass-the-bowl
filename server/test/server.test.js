// Run: node --test server/test/   Real requests to a real server on a free port, with a temporary folder.
const test = require('node:test'), eq = require('node:assert').strict, fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { createApp } = require('../server.js'), { Funds } = require('../funds.js'), G = require('../../app/campaign.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ptb-')), MANY = { create: [1e6, 1e6], give: [1e6, 1e6], edit: [1e6, 1e6], view: [1e6, 1e6] };
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
async function up(t, o = {}) {
  const dir = o.dir || tmp(), s = createApp({ dir, limits: MANY, log() {}, ...o }); await new Promise(r => s.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${s.address().port}`;
  const stop = () => new Promise(r => { s.closeAllConnections(); s.close(r); }); t.after(async () => { await stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const call = async (method, p, body, h = {}) => { const r = await fetch(base + p, { method, redirect: 'manual', headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...h }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); const text = await r.text(); let v = null; try { v = JSON.parse(text); } catch { /* a page */ } return { status: r.status, h: r.headers, text, ...v }; };
  return { dir, base, call, stop, s, make: async (c = G.example()) => { const r = await call('POST', '/api/f', c); eq.equal(r.status, 201); return { ...r, auth: { Authorization: 'Bearer ' + r.key } }; } };
}
// A donor's browser: keeps the cookie, sends what it showed on the screen.
function donor(x, id, cookie = '') {
  return { get cookie() { return cookie; }, async see() { for (let i = 0; ; i++) try { return await this.look(); } catch (e) { if (i > 5) throw e; } }, look() { return x.call('GET', '/api/f/' + id, undefined, cookie ? { Cookie: cookie } : {}); },
    async give(animal, amount, req = hex(), shown) { const v = shown || await this.see(), q = G.quote(v.campaign, animal, amount, x.s.funds.today(), v.me) || {}; let r; for (let i = 0; !r; i++) try { r = await x.call('POST', `/api/f/${id}/give`, { animal, amount, match: q.match, got: q.got, req }, cookie ? { Cookie: cookie } : {}); } catch (e) { if (i > 5) throw e; } cookie = r.h.get('set-cookie')?.split(';')[0] || cookie; return r; } };
}
const total = c => G.r2(c.animals.reduce((s, a) => s + a.raised, 0) + c.spare);

test('a gift from one device is seen on another, and by the shelter', async t => {
  const x = await up(t), f = await x.make(), a = donor(x, f.id), b = donor(x, f.id), r = await a.give('a1', 30);
  eq.deepEqual([r.status, r.receipt.match, r.receipt.left], [200, 30, 0]); const v = await b.see(); eq.equal(v.campaign.animals[0].raised, 120); eq.equal(v.campaign.sponsor.used, 1890); eq.deepEqual(v.campaign.gifts, [], 'donors do not see the list of gifts');
  const s = await x.call('GET', '/api/f/' + f.id, undefined, f.auth); eq.deepEqual([s.campaign.gifts.length, s.campaign.gifts[0].amount, s.campaign.gifts[0].match], [1, 30, 30]);
  eq.equal((await x.call('GET', `/api/f/${f.id}?rev=${s.rev}`)).status, 204);
});
test('300 gifts at the same moment: nothing lost, the sponsor never overspends', async t => {
  const x = await up(t), c = G.blank(); c.animals = [{ id: 'a1', name: 'A', kind: 'dog', goal: 1e5, raised: 0 }, { id: 'a2', name: 'B', kind: 'cat', goal: 700, raised: 0 }]; c.sponsor = { name: 'S', budget: 1000, cap: 50, used: 0 };
  const f = await x.make(c), rs = await Promise.all(Array.from({ length: 300 }, async (_, i) => { const d = donor(x, f.id); let r, n = 0; do r = await d.give(i % 3 ? 'a1' : 'a2', 7 + i % 5); while (r.status === 409 && ++n < 400 && G.quote(r.campaign, i % 3 ? 'a1' : 'a2', 7 + i % 5, x.s.funds.today(), r.me)); return r; }));
  const ok = rs.filter(r => r.status === 200), end = (await x.call('GET', '/api/f/' + f.id, undefined, f.auth)).campaign, paid = ok.reduce((s, r) => s + r.receipt.amount, 0), matched = ok.reduce((s, r) => s + r.receipt.match, 0);
  eq.ok(ok.length > 200); eq.equal(G.r2(matched), 1000); eq.equal(end.sponsor.used, 1000); eq.equal(total(end), G.r2(paid + matched)); eq.ok(end.animals[1].raised <= 700); for (const r of rs) eq.ok(r.status === 200 || r.status === 409);
});
test('the same gift sent twice is counted once', async t => {
  const x = await up(t), f = await x.make(), d = donor(x, f.id), v = await d.see(), req = hex(), [a, b] = await Promise.all([d.give('a4', 20, req, v), d.give('a4', 20, req, v)]), c = await d.give('a4', 20, req, v);
  for (const r of [a, b, c]) eq.deepEqual([r.status, r.receipt.amount, r.receipt.match], [200, 20, 20]); eq.equal((await d.see()).campaign.animals[3].raised, 680);
});
test('one doubling per browser per month, and a new month starts afresh', async t => {
  let now = Date.UTC(2026, 11, 31, 15, 0); const x = await up(t, { now: () => now }), f = await x.make(), d = donor(x, f.id);
  eq.equal((await d.give('a4', 10)).receipt.match, 10); const two = await d.give('a4', 10); eq.deepEqual([two.receipt.match, two.receipt.why], [0, 'once']); eq.equal((await donor(x, f.id).give('a4', 10)).receipt.match, 10);
  now = Date.UTC(2026, 11, 31, 16, 1); eq.equal((await d.give('a4', 10)).receipt.match, 10, 'midnight in Malaysia is 16:00 UTC');
});
test('if the numbers changed while the donor was choosing, nothing is taken', async t => {
  const x = await up(t), f = await x.make(), a = donor(x, f.id), b = donor(x, f.id), old = await a.see(); await b.give('a1', 20); const r = await a.give('a1', 30, hex(), old);
  eq.deepEqual([r.status, r.error, r.campaign.animals[0].raised], [409, 'changed', 100]); eq.equal((await a.give('a1', 30)).receipt.spare, 10);
});
test('after a restart everything is still there', async t => {
  const dir = tmp(), x = await up(t, { dir }), f = await x.make(), d = donor(x, f.id); await d.give('a1', 30); await x.stop();
  fs.writeFileSync(path.join(dir, 'aaaaaaaaaaaa.json'), '{"id":"aaaa'); fs.writeFileSync(path.join(dir, f.id + '.json.12.tmp'), 'half');
  const said = [], y = new Funds({ dir, log: s => said.push(s) }), v = y.get(f.id, { token: d.cookie.slice(4) }); eq.deepEqual([v.campaign.animals[0].raised, v.me.month !== ''], [120, true]);
  eq.equal(said.length, 1, 'the broken file is reported and skipped'); eq.ok(!fs.readdirSync(dir).some(n => n.endsWith('.tmp')));
});
test('if the disk refuses, the donor is not told "done"', async t => {
  const x = await up(t), f = await x.make(), d = donor(x, f.id); await d.see(); const file = x.s.funds.file.bind(x.s.funds); x.s.funds.file = () => path.join(x.dir, 'no', 'such', 'folder.json');
  eq.equal((await d.give('a4', 10)).status, 500); x.s.funds.file = file; eq.equal((await d.see()).campaign.animals[3].raised, 640);
});
test('only the key holder can change a fundraiser, and gifts survive the change', async t => {
  const x = await up(t), f = await x.make(), g = await x.make(), d = donor(x, f.id), url = `/api/f/${f.id}/edit`, op = { do: 'animal', id: 'a4', field: 'raised', value: 650, was: 640 };
  for (const h of [{}, { Authorization: 'Bearer ' }, { Authorization: 'Bearer nope' }, g.auth]) eq.equal((await x.call('POST', url, op, h)).status, 403); eq.equal((await x.call('GET', '/api/f/' + f.id, undefined, g.auth)).status, 403);
  await d.give('a4', 30); eq.equal((await x.call('POST', url, op, f.auth)).campaign.animals[3].raised, 710); eq.equal((await x.call('POST', url, { do: 'sponsor', field: 'used', value: 0 }, f.auth)).status, 400);
  const saved = fs.readFileSync(path.join(x.dir, f.id + '.json'), 'utf8'); eq.ok(!saved.includes(f.key) && !saved.includes(d.cookie.slice(4)), 'neither the key nor the cookie is on the disk'); eq.ok(!saved.includes('127.0.0.1'));
  eq.equal((await x.call('POST', `/api/f/${f.id}/close`, {}, g.auth)).status, 403); eq.equal((await x.call('POST', `/api/f/${f.id}/close`, {}, f.auth)).status, 200); eq.equal((await d.see()).status, 404); eq.ok(!fs.existsSync(path.join(x.dir, f.id + '.json')));
});
test('photos: only real pictures, served by us, removed when replaced', async t => {
  const x = await up(t), f = await x.make(), jpg = n => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.alloc(40, n)]).toString('base64'), put = value => x.call('POST', `/api/f/${f.id}/edit`, { do: 'animal', id: 'a1', field: 'photo', value }, f.auth);
  const a = await put(jpg(1)), url = a.campaign.animals[0].photo; eq.match(url, /^p\/[a-z0-9]{12}-[a-f0-9]{16}\.jpg$/); const pic = await fetch(`${x.base}/${url}`); eq.deepEqual([pic.status, pic.headers.get('content-type'), pic.headers.get('x-content-type-options')], [200, 'image/jpeg', 'nosniff']);
  for (const v of ['data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64'), 'data:text/html;base64,AAAA', 'https://evil.example/a.jpg', 'p/bbbbbbbbbbbb-0123456789abcdef.jpg', 5]) eq.equal((await put(v)).status, 400);
  await put(jpg(2)); eq.equal((await fetch(`${x.base}/${url}`)).status, 404); eq.equal(fs.readdirSync(path.join(x.dir, 'photos')).length, 1); await put(''); eq.equal(fs.readdirSync(path.join(x.dir, 'photos')).length, 0);
});
test('odd requests get a short refusal and the server stays up', async t => {
  const x = await up(t), f = await x.make(), give = `/api/f/${f.id}/give`, good = { animal: 'a4', amount: 5, match: 5, got: 10, req: hex() };
  for (const [m, p, b, h, want] of [['POST', give, '{', {}, 400], ['POST', give, '[1', {}, 400], ['POST', give, 'null', {}, 400], ['POST', give, { ...good, req: 'x' }, {}, 400], ['POST', give, { ...good, amount: '5' }, {}, 400], ['POST', give, { ...good, amount: -5 }, {}, 409], ['POST', give, { ...good, amount: 1e9 }, {}, 409], ['POST', give, { ...good, animal: '__proto__' }, {}, 409],
    ['POST', give, good, { Origin: 'https://evil.example' }, 403], ['POST', give, good, { Origin: 'null' }, 403], ['POST', give, JSON.stringify(good), { 'Content-Type': 'text/plain' }, 403], ['POST', give, { ...good, pad: 'x'.repeat(5000) }, {}, 413], ['GET', give, undefined, {}, 405], ['DELETE', '/api/f/' + f.id, undefined, {}, 405], ['POST', '/api/f/zzzzzzzzzzzz/give', good, {}, 404],
    ['GET', '/api/f/..%2f..%2fetc', undefined, {}, 404], ['GET', '/api/f/__proto__', undefined, {}, 404], ['GET', '/api/x', undefined, {}, 404], ['GET', '/p/..%2f' + f.id + '.json', undefined, {}, 404], ['GET', '/test/campaign.test.js', undefined, {}, 404], ['GET', '/server.js', undefined, {}, 404], ['PUT', '/index.html', 'x', {}, 405]]) eq.equal((await x.call(m, p, b, h)).status, want, `${m} ${p} ${JSON.stringify(b)?.slice(0, 60)}`);
  const raw = await new Promise(r => { const q = http.request(x.base, { path: '/../server/funds.js' }, a => { a.resume(); r(a.statusCode); }); q.end(); }); eq.equal(raw, 404); eq.equal((await donor(x, f.id).give('a4', 5)).status, 200);
});
test('pages, cache and the lock on the donor table', async t => {
  const x = await up(t); eq.equal((await x.call('GET', '/')).h.get('location'), 'index.html'); const p = await x.call('GET', '/index.html'); eq.equal(p.status, 200); eq.match(p.text, /connect-src 'none'/, 'the page with the donor table may not talk to anyone, our server included');
  eq.equal((await x.call('GET', '/index.html', undefined, { 'If-None-Match': p.h.get('etag') })).status, 304); eq.equal(p.h.get('content-security-policy'), "frame-ancestors 'none'"); eq.match((await x.call('GET', '/give.html')).text, /connect-src 'self'/);
});
test('too many requests, too many fundraisers, and old ones', async t => {
  const x = await up(t, { limits: { ...MANY, create: [2, 1e6] } }); await x.make(); await x.make(); eq.equal((await x.call('POST', '/api/f', G.example())).status, 429);
  let now = Date.now(); const dir = tmp(), f = new Funds({ dir, max: 2, now: () => now }), a = f.create(G.example()), b = f.create(G.example()); eq.equal(f.create({}).status, 507);
  now += 40 * 864e5; f.get(b.id, { key: b.key }); now += 30 * 864e5; f.expire(); eq.deepEqual([f.get(a.id).status, f.get(b.id).status], [404, 200], 'the one the shelter still opens is kept'); fs.rmSync(dir, { recursive: true });
});

test('example drawings survive sharing and are served as pictures', async t => {
  const a = await up(t), f = await a.make(); eq.equal(f.campaign.animals[0].photo, 'img/bruno.webp');
  const r = await fetch(a.base + '/img/bruno.webp'); eq.equal(r.status, 200); eq.equal(r.headers.get('content-type'), 'image/webp'); eq.equal(Buffer.from(await r.arrayBuffer()).toString('latin1', 8, 12), 'WEBP');
  for (const p of ['/img/', '/img/nobody.webp', '/img/..%2fcampaign.js']) eq.equal((await a.call('GET', p)).status, 404, p);
});
