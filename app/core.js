// Reads a table of gifts, builds donors, scores them. No network, no storage, no page access: works in a browser and in Node.
(function (g) {
  'use strict';
  const MODEL = g.MODEL || (typeof require !== 'undefined' ? require('./model.js') : null);

  // ---------- reading the file ----------
  function decode(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0x50 && b[1] === 0x4b) throw new Error('xlsx');
    if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('xlsx');
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
  }

  function split(text, sep) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell.trim() === '') { q = true; cell = ''; }
      else if (c === sep) { row.push(cell.trim()); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    row.push(cell.trim()); rows.push(row); rows.forEach((r, i) => { r.line = i + 1; }); // the row number people see in a spreadsheet
    return rows.filter(r => r.some(x => x !== ''));
  }

  function readTable(text) {
    text = text.replace(/^\uFEFF/, '');
    const hint = /^sep=(.)\r?\n/i.exec(text); if (hint) text = text.slice(hint[0].length);
    const head = text.split(/\r?\n/, 1)[0];
    const sep = hint ? hint[1] : [',', ';', '\t', '|'].map(s => [split(head, s)[0]?.length || 0, s]).sort((a, b) => b[0] - a[0])[0][1];
    const rows = split(text, sep);
    // some exports put a title above the header: start from the first row that names both a date and an amount
    let h = rows.slice(0, 10).findIndex(r => { const m = guess(r); return m.date >= 0 && m.amount >= 0; });
    if (h < 0) h = 0;
    return { header: rows[h] || [], rows: rows.slice(h + 1) };
  }

  // ---------- which column is which ----------
  const WORDS = {
    stop: /do.?not.?(contact|email|call|mail)|opt.?out|unsubscrib|jangan.?hubungi|не.?писать|отпис/i,
    contact: /e-?mail|emel|phone|mobile|whats.?app|telefon|no\.? ?tel|почт|телефон|contact|hubungi/i,
    animal: /animal|\bpet\b|pet.?name|haiwan|kucing|anjing|животн|питом|кличк/i,
    date: /date|tarikh|дата|\bday\b|when/i,
    amount: /amount|jumlah|amaun|сумм|donat(ion|ed)$|\bgift\b|\brm\b|\bmyr\b|value|\btotal\b/i,
    name: /name|nama|donor|penderma|имя|фио|донор|giver|supporter/i,
  };
  function guess(header) {
    const m = { name: -1, date: -1, amount: -1, contact: -1, animal: -1, stop: -1 }, used = new Set();
    for (const k of Object.keys(WORDS)) {
      const i = header.findIndex((h, j) => !used.has(j) && WORDS[k].test(h));
      if (i >= 0) { m[k] = i; used.add(i); }
    }
    return m;
  }

  // ---------- dates and amounts ----------
  const MONTHS = { jan: 1, feb: 2, mar: 3, mac: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, ogo: 8, ogos: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dis: 12,
    янв: 1, фев: 2, мар: 3, апр: 4, май: 5, мая: 5, июн: 6, июл: 7, авг: 8, сен: 9, окт: 10, ноя: 11, дек: 12 };
  const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return y >= 1970 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? { y, m, d, n: t.getTime() / 864e5 } : null; };
  const year = s => s.length === 2 ? (+s > 69 ? 1900 : 2000) + +s : +s;
  const NUMERIC = /^(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{4}|\d{2})\b/;

  function dateOrder(values) {
    let dmy = 0, mdy = 0, any = 0;
    for (const v of values) { const m = NUMERIC.exec(v || ''); if (m) { any++; if (+m[1] > 12) dmy++; if (+m[2] > 12) mdy++; } }
    return !any ? 'none' : dmy >= mdy ? (dmy ? 'dmy' : 'unsure') : 'mdy';
  }
  function parseDate(s, order) {
    s = String(s ?? '').trim(); let m;
    if ((m = /^(\d{4})[./\-](\d{1,2})[./\-](\d{1,2})/.exec(s))) return real(+m[1], +m[2], +m[3]);
    if ((m = NUMERIC.exec(s))) return order === 'mdy' ? real(year(m[3]), +m[1], +m[2]) : real(year(m[3]), +m[2], +m[1]);
    const mon = w => MONTHS[w.toLowerCase().slice(0, 4)] || MONTHS[w.toLowerCase().slice(0, 3)];
    if ((m = /^(\d{1,2})[\s\-.]*([^\s\d.,\-]{3,})[\s\-.,]*(\d{4}|\d{2})\b/.exec(s)) && mon(m[2])) return real(year(m[3]), mon(m[2]), +m[1]);
    if ((m = /^([^\s\d.,\-]{3,})[\s.]*(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{4})\b/i.exec(s)) && mon(m[1])) return real(+m[3], mon(m[1]), +m[2]);
    if (/^\d{5}(\.\d+)?$/.test(s) && +s > 20000 && +s < 70000) { const t = new Date(Math.floor(+s - 25569) * 864e5); return real(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
    return null;
  }
  function parseAmount(s) {
    s = String(s ?? '').trim(); const neg = /^\(.*\)$/.test(s) || /-\s*(?:rm|myr|\$)?\s*\d/i.test(s) && !/\d\s*-\s*\d/.test(s);
    let t = (s.match(/\d[\d.,\s\u00a0']*/) || [''])[0].replace(/[\s\u00a0']/g, '').replace(/[.,]+$/, ''); if (!t) return NaN;
    const c = t.lastIndexOf(','), p = t.lastIndexOf('.');
    if (c >= 0 && p >= 0) t = c > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (c >= 0) t = /^\d+,\d{1,2}$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
    const v = Number(t); return neg ? -v : v;
  }

  // ---------- donors ----------
  const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const contactKey = s => { s = norm(s); if (s.includes('@')) return s; const d = s.replace(/\D/g, ''); return d.length >= 7 ? d.replace(/^(00)?60/, '0') : ''; };
  const yes = s => /^(1|y|yes|true|x|stop|ya|да|не писать|do not contact|unsubscribed|opt(ed)?.?out)$/i.test(String(s || '').trim());

  function buildDonors(rows, col, today, order) {
    const cell = (r, k) => col[k] >= 0 ? r[col[k]] ?? '' : '';
    order = order || dateOrder(rows.map(r => cell(r, 'date')));
    const report = { rows: rows.length, gifts: 0, noName: 0, badDate: 0, badAmount: 0, refund: 0, future: 0, duplicate: 0, withAnimal: 0, order, examples: [] };
    const skip = (why, i) => { report[why]++; if (report.examples.length < 5) report.examples.push({ line: rows[i].line, why }); };
    const contacts = new Map();
    for (const r of rows) { const n = norm(cell(r, 'name')), c = contactKey(cell(r, 'contact')); if (n && c) { if (!contacts.has(n)) contacts.set(n, new Set()); contacts.get(n).add(c); } }
    const donors = new Map(), seen = new Set(), stopped = new Set();
    rows.forEach((r, i) => {
      const name = String(cell(r, 'name')).trim(), n = norm(name); let c = contactKey(cell(r, 'contact'));
      if (!n && !c) return skip('noName', i);
      if (!c && contacts.get(n)?.size === 1) c = [...contacts.get(n)][0];
      const key = c ? 'c:' + c : 'n:' + n;
      if (yes(cell(r, 'stop'))) stopped.add(key);
      const date = parseDate(cell(r, 'date'), order); if (!date) return skip('badDate', i);
      if (date.n > today.n) return skip('future', i);
      const amount = parseAmount(cell(r, 'amount')); if (!(Math.abs(amount) > 0)) return skip('badAmount', i);
      if (amount < 0) return skip('refund', i);
      const animal = String(cell(r, 'animal')).trim(), id = [key, date.n, amount, norm(animal)].join('|');
      if (seen.has(id)) return skip('duplicate', i);
      seen.add(id); report.gifts++; if (animal) report.withAnimal++;
      if (!donors.has(key)) donors.set(key, { key, name: name || String(cell(r, 'contact')).trim(), contact: '', gifts: [] });
      const d = donors.get(key); if (!d.contact) d.contact = String(cell(r, 'contact')).trim();
      d.gifts.push({ date, amount, animal });
    });
    const list = [...donors.values()];
    for (const d of list) { d.gifts.sort((a, b) => a.date.n - b.date.n); d.stop = stopped.has(d.key); }
    report.donors = list.length; report.stopped = list.filter(d => d.stop).length;
    return { donors: list, report };
  }

  // ---------- the model ----------
  const median = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : 0; };
  function features(gifts, today) {
    const ago = t => (today.y - t.y) * 12 + today.m - t.m, last = gifts[gifts.length - 1];
    return { recency: ago(last.date), tenure: ago(gifts[0].date), n: gifts.length, max: Math.max(...gifts.map(x => x.amount)), last: last.amount };
  }
  function predict(f, scale) {
    let a = MODEL.chance.bias, b = MODEL.amount.bias;
    MODEL.features.forEach((k, i) => {
      let v = MODEL.money[i] ? f[k] / scale : f[k]; if (MODEL.log[i]) v = Math.log1p(Math.max(0, v));
      v = Math.min(MODEL.hi[i], Math.max(MODEL.lo[i], v));
      a += MODEL.chance.coef[i] * (v - MODEL.chance.mean[i]) / MODEL.chance.scale[i];
      b += MODEL.amount.coef[i] * (v - MODEL.amount.mean[i]) / MODEL.amount.scale[i];
    });
    return { chance: 1 / (1 + Math.exp(-a)), amount: Math.exp(b) * scale };
  }
  function scoreAll(donors, today) {
    for (const d of donors) d.f = features(d.gifts, today);
    const scale = median(donors.map(d => d.f.last)) || 1;
    for (const d of donors) { Object.assign(d, predict(d.f, scale)); d.worth = d.chance * d.amount * Math.pow(d.f.max / scale, MODEL.boost); }
    return scale;
  }
  // Who to write to: not opted out, not a gift in the last `rest` months. Order: expected gift, raised for people who once gave a lot.
  function weekList(donors, today, { limit = 200, rest = 3 } = {}) {
    const free = donors.filter(d => !d.stop && today.n - d.gifts[d.gifts.length - 1].date.n >= rest * 30.4);
    const mean = free.reduce((s, d) => s + d.chance, 0) / (free.length || 1);
    for (const d of free) d.lift = d.chance / mean;
    return { list: [...free].sort((a, b) => b.worth - a.worth || (a.key < b.key ? -1 : 1)).slice(0, Math.max(0, limit)), free: free.length, resting: donors.filter(d => !d.stop).length - free.length };
  }

  // The newest gift to an animal with news gives a personal message. Without such a link the message claims nothing.
  function newsFor(d, news) {
    for (let i = d.gifts.length - 1; i >= 0; i--) { const k = news[norm(d.gifts[i].animal)]; if (d.gifts[i].animal && k) return { animal: d.gifts[i].animal, kind: k, personal: true }; }
    const first = Object.keys(news).find(k => news[k] === 'home') || Object.keys(news).find(k => news[k]);
    return first ? { animal: null, id: first, kind: news[first], personal: false } : null;
  }
  // Spreadsheet programs run cells that start with = + - @ as formulas: a leading apostrophe stops that.
  const csvCell = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v) && !/^\+?[\d\s()-]+$/.test(v)) v = "'" + v; return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const toCSV = rows => '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const day = (date = new Date()) => real(date.getFullYear(), date.getMonth() + 1, date.getDate());

  g.Core = { decode, readTable, guess, dateOrder, parseDate, parseAmount, buildDonors, features, predict, scoreAll, weekList, newsFor, toCSV, median, norm, day, real };
  if (typeof module !== 'undefined') module.exports = g.Core;
})(typeof window !== 'undefined' ? window : globalThis);
