// The small server behind a shared fundraiser. No libraries. Run: node server/server.js
// Settings (environment): PORT, HOST (127.0.0.1 = this computer only), DATA (folder), PROXY=1 (behind one trusted proxy).
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { createHash, randomBytes } = require('node:crypto');
const { Funds } = require('./funds.js');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const LIMITS = { create: [10, 36e5], give: [60, 6e5], edit: [600, 6e5], view: [3000, 6e5] }; // requests per time, for one address
const SIZES = { create: 42e5, edit: 42e4, give: 2000 };

// Pages are read once at start: only the files listed here can ever be served.
function readPages(dir) {
  const m = new Map();
  for (const f of [...fs.readdirSync(dir), ...fs.readdirSync(path.join(dir, 'img')).map(f => 'img/' + f)]) { const type = TYPES[path.extname(f)]; if (!type) continue; const data = fs.readFileSync(path.join(dir, f)); m.set('/' + f, { type, data, gz: zlib.gzipSync(data), tag: `"${createHash('sha256').update(data).digest('hex').slice(0, 20)}"` }); }
  return m;
}
function body(req, max) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0; if (+req.headers['content-length'] > max) return no({ status: 413, error: 'big' });
    req.on('data', d => { n += d.length; if (n > max) { no({ status: 413, error: 'big' }); req.pause(); } else parts.push(d); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { no({ status: 400, error: 'bad' }); } }); req.on('error', () => no({ status: 400, error: 'bad' }));
  });
}
function createApp({ dir, app = path.join(__dirname, '..', 'app'), proxy = false, limits = LIMITS, log = console.error, ...rest }) {
  const funds = new Funds({ dir, ...rest }), pages = readPages(app), hits = new Map();
  // Addresses are only counted in memory, never written down.
  const address = req => { let a = proxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress || ''; a = a.replace(/^::ffff:/, ''); return a.includes(':') ? a.split(':').slice(0, 4).join(':') : a; };
  function allowed(kind, req) { const k = kind + ' ' + address(req), t = Date.now(), h = hits.get(k); if (!h || h.until < t) { hits.set(k, { n: 1, until: t + limits[kind][1] }); return true; } return ++h.n <= limits[kind][0]; }
  const timer = setInterval(() => { const t = Date.now(); for (const [k, h] of hits) if (h.until < t) hits.delete(k); }, 6e5), daily = setInterval(() => { try { funds.expire(); } catch (e) { log(e); } }, 864e5); timer.unref(); daily.unref();

  function send(res, status, headers, data) { res.writeHead(status, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...headers }); res.end(data); }
  const json = (res, { status, ...v }, extra) => status === 204 ? send(res, 204, { 'Cache-Control': 'no-store', ...extra }) : send(res, status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }, JSON.stringify(v));
  const token = req => /(?:^|;\s*)ptb=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie || '')?.[1] || '';
  const key = req => /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];

  async function api(req, res, parts, url) {
    const [, id, act] = parts;
    if (parts[0] === 'health' && parts.length === 1) return json(res, { status: 200, ok: true });
    if (parts[0] !== 'f' || parts.length > 3) return json(res, { status: 404, error: 'path' });
    const kind = !id ? 'create' : !act ? 'view' : { give: 'give', edit: 'edit', close: 'edit' }[act]; if (!kind) return json(res, { status: 404, error: 'path' });
    if (req.method !== (kind === 'view' ? 'GET' : 'POST')) return json(res, { status: 405, error: 'method' }, { Allow: kind === 'view' ? 'GET' : 'POST' });
    if (!allowed(kind, req)) return json(res, { status: 429, error: 'slow' });
    if (kind === 'view') { const rev = url.searchParams.get('rev'); return json(res, funds.get(id, { token: token(req), key: req.headers.authorization === undefined ? undefined : key(req) || '', rev: rev === null ? undefined : Number(rev) })); }
    // Other sites must not be able to press our buttons.
    const from = req.headers.origin; let same = true; if (from !== undefined) try { same = new URL(from).host === req.headers.host; } catch { same = false; }
    if (!same || !/^application\/json\b/.test(req.headers['content-type'] || '')) return json(res, { status: 403, error: 'origin' });
    const v = await body(req, SIZES[kind]);
    if (kind === 'create') return json(res, funds.create(v));
    if (act === 'edit') return json(res, funds.edit(id, key(req), v));
    if (act === 'close') return json(res, funds.close(id, key(req)));
    // A random number in a cookie, set only when a gift is made: it answers "was this browser's gift doubled this month?" and nothing else.
    const old = token(req), t = old || randomBytes(16).toString('hex'), secure = proxy && req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return json(res, funds.give(id, v, t), old ? {} : { 'Set-Cookie': `ptb=${t}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax${secure}` });
  }
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'), p = url.pathname;
      if (p.startsWith('/api/')) return await api(req, res, p.slice(5).split('/'), url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, { status: 405, error: 'method' }, { Allow: 'GET, HEAD' });
      if (p === '/') return send(res, 302, { Location: 'index.html', 'Cache-Control': 'no-store' });
      if (p.startsWith('/p/')) {
        const f = funds.photo(p.slice(3)), data = f && await fs.promises.readFile(f).catch(() => null); if (!data) return json(res, { status: 404, error: 'path' });
        return send(res, 200, { 'Content-Type': TYPES[path.extname(f)], 'Content-Length': data.length, 'Cache-Control': 'public, max-age=31536000, immutable' }, req.method === 'HEAD' ? undefined : data);
      }
      const page = pages.get(p); if (!page) return send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found');
      const h = { 'Content-Type': page.type, ETag: page.tag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', ...(p.endsWith('.html') ? { 'Content-Security-Policy': "frame-ancestors 'none'" } : {}) };
      if (req.headers['if-none-match'] === page.tag) return send(res, 304, h);
      const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), data = gz ? page.gz : page.data;
      send(res, 200, { ...h, 'Content-Length': data.length, ...(gz ? { 'Content-Encoding': 'gzip' } : {}) }, req.method === 'HEAD' ? undefined : data);
    } catch (e) {
      const known = e && e.status; if (!known) log(e); if (res.headersSent) return res.destroy();
      json(res, known ? e : { status: 500, error: 'server' }, known === 413 ? { Connection: 'close' } : {});
    }
  });
  server.requestTimeout = 3e4; server.headersTimeout = 1e4; server.funds = funds;
  server.on('close', () => { clearInterval(timer); clearInterval(daily); });
  return server;
}
module.exports = { createApp };

if (require.main === module) {
  const port = +process.env.PORT || 8130, host = process.env.HOST || '127.0.0.1', dir = path.resolve(process.env.DATA || path.join(__dirname, '..', 'data', 'fund'));
  const server = createApp({ dir, proxy: process.env.PROXY === '1' });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy: the server is probably already running.` : e.message); process.exit(1); });
  server.listen(port, host, () => {
    console.log(`Pass the Bowl: http://127.0.0.1:${port}/\nFundraisers are kept in ${dir}`);
    if (host === '0.0.0.0') for (const a of Object.values(require('node:os').networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`From a phone on the same Wi-Fi: http://${a.address}:${port}/`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
}
