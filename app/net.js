// Talks to our own small server about the shared fundraiser. Loaded only by the donor page and the fundraiser page,
// never by the page with the donor table.
(function (g) {
  'use strict';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function call(method, path, { body, key, tries = 1 } = {}) {
    for (let i = 1; ; i++) {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000); let out = { status: 0 };
      try {
        const r = await fetch('api/' + path, { method, cache: 'no-store', credentials: 'same-origin', signal: stop.signal, body: body ? JSON.stringify(body) : undefined, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { Authorization: 'Bearer ' + key } : {}) } });
        // Without our JSON this is some other server or a file host.
        out = r.status === 204 ? { status: 204 } : { ...await r.json(), status: r.status };
      } catch { /* no connection: status stays 0 */ } finally { clearTimeout(timer); }
      if ((out.status && out.status < 500) || i >= tries) return out; await wait(700 * i);
    }
  }
  const web = /^https?:$/.test(location.protocol), rev = n => n ? '?rev=' + n : '';
  g.Net = {
    web, local: /^(localhost|\[::1\]|(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+)$/.test(location.hostname),
    alive: async () => web && (await call('GET', 'health')).ok === true,
    create: c => call('POST', 'f', { body: c }),
    view: (id, n, key) => call('GET', `f/${id}${rev(n)}`, { key, tries: 2 }),
    edit: (s, op) => call('POST', `f/${s.id}/edit`, { body: op, key: s.key }),
    close: s => call('POST', `f/${s.id}/close`, { body: {}, key: s.key }),
    // Sending the same gift again is safe: the server knows it by `req`.
    give: (id, gift) => call('POST', `f/${id}/give`, { body: gift, tries: 3 }),
    req: () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('') };
})(window);
