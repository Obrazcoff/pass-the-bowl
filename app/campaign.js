// The fundraiser: animals who need the bowl, the sponsor's limited budget, and what one gift does. Payments are a trial.
// These rules run in both places: in the browser for a private trial, and on the server for a shared fundraiser.
(function (g) {
  'use strict';
  const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100, MAX_GIFT = 10000;
  const num = (v, lo, hi, d) => { v = v == null || (typeof v === 'string' && v.trim() === '') ? NaN : Number(v); return Number.isFinite(v) ? r2(Math.min(hi, Math.max(lo, v))) : d; };
  const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
  // Text can be one string (typed by the shelter) or {ru, en} (the built-in example).
  const text = (v, n) => v && typeof v === 'object' ? { ru: str(v.ru, n), en: str(v.en, n) } : str(v, n);
  const say = (v, lang) => v && typeof v === 'object' ? v[lang] || v.en || '' : v || '';
  // A photo is either inside the data or a file our own server keeps. Never a link to someone else's site.
  // img/... are the drawings of the invented example animals. They belong to the example, not to a name.
  const DRAWN = /^img\/(bruno|kiki|tompok|oyen)\.webp$/, PHOTO = /^(img\/(bruno|kiki|tompok|oyen)\.webp|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|p\/[a-z0-9]{12}-[a-f0-9]{16}\.(jpg|png|webp))$/, MAX_ANIMALS = 12, KINDS = ['dog', 'cat', 'other'];

  const example = () => ({
    shelter: { ru: 'Приют «Пример»', en: 'Example Shelter' },
    animals: [
      { id: 'a1', name: 'Bruno', kind: 'dog', photo: 'img/bruno.webp', need: { ru: 'прививка', en: 'vaccination' }, goal: 120, raised: 60 },
      { id: 'a2', name: 'Kiki', kind: 'cat', photo: 'img/kiki.webp', need: { ru: 'стерилизация', en: 'spaying' }, goal: 250, raised: 90 },
      { id: 'a3', name: 'Tompok', kind: 'cat', photo: 'img/tompok.webp', need: { ru: 'корм на месяц', en: 'a month of food' }, goal: 80, raised: 45 },
      { id: 'a4', name: 'Oyen', kind: 'cat', photo: 'img/oyen.webp', need: { ru: 'операция на лапе', en: 'leg surgery' }, goal: 1800, raised: 640 }],
    sponsor: { name: { ru: 'Лавка «Пример»', en: 'Example Pet Shop' }, budget: 5000, cap: 50, used: 1860 }, spare: 0, gifts: [] });
  const blank = () => ({ shelter: '', animals: [], sponsor: { name: '', budget: 0, cap: 50, used: 0 }, spare: 0, gifts: [] });

  // Anything read from storage or typed in passes through here, so the numbers below can be trusted.
  function clean(c) {
    c = c && typeof c === 'object' ? c : {}; const s = c.sponsor && typeof c.sponsor === 'object' ? c.sponsor : {}, ids = new Set();
    const animals = (Array.isArray(c.animals) ? c.animals : []).slice(0, MAX_ANIMALS).filter(a => a && typeof a === 'object').map((a, i) => {
      let id = /^a\d{1,6}$/.test(a.id) ? a.id : 'a' + (i + 1); while (ids.has(id)) id = 'a' + (+id.slice(1) + 1); ids.add(id);
      const goal = num(a.goal, 1, 1e6, 100);
      return { id, name: str(a.name, 40), kind: KINDS.includes(a.kind) ? a.kind : 'other', need: text(a.need, 80), goal, raised: num(a.raised, 0, goal, 0), photo: typeof a.photo === 'string' && a.photo.length < 3e5 && PHOTO.test(a.photo) ? a.photo : '' };
    });
    const budget = num(s.budget, 0, 1e7, 0);
    const gifts = (Array.isArray(c.gifts) ? c.gifts : []).slice(-200).filter(x => x && typeof x === 'object').map(x => ({ day: str(x.day, 10), name: str(x.name, 40), amount: num(x.amount, 0, MAX_GIFT, 0), match: num(x.match, 0, MAX_GIFT, 0) }));
    // seq: the highest animal number ever used, so a deleted animal's number never goes to a new one.
    return { seq: Math.round(Math.max(num(c.seq, 0, 1e5, 0), 0, ...animals.map(a => +a.id.slice(1)))), shelter: text(c.shelter, 60), animals, sponsor: { name: text(s.name, 60), budget, cap: num(s.cap, 1, MAX_GIFT, 50), used: num(s.used, 0, budget, 0) }, spare: num(c.spare, 0, 1e9, 0),
      doubled: Math.round(num(c.doubled, 0, 1e9, gifts.filter(x => x.match).length)), gifts };
  }
  const left = a => r2(a.goal - a.raised), full = a => left(a) <= 0, month = d => `${d.y}-${d.m}`;

  // What a gift would do. The sponsor never pays above the cap, the budget, or what the animal still needs.
  function quote(c, id, amount, today, me = {}) {
    const a = c.animals.find(x => x.id === id); amount = r2(Number(amount));
    if (!a || full(a) || !(amount >= 1 && amount <= MAX_GIFT)) return null;
    const need = left(a), pot = r2(c.sponsor.budget - c.sponsor.used);
    const why = !c.sponsor.budget ? 'none' : me.month === month(today) ? 'once' : pot <= 0 ? 'empty' : amount >= need ? 'enough' : 'ok';
    const match = why === 'ok' ? r2(Math.min(amount, c.sponsor.cap, pot, need - amount)) : 0, got = r2(Math.min(need, amount + match));
    return { amount, match, why, got, spare: r2(amount + match - got), left: r2(need - got) };
  }
  // Returns new objects and never changes the old ones.
  function give(c, id, amount, today, me = {}) {
    const q = quote(c, id, amount, today, me); if (!q) return null;
    const a = c.animals.find(x => x.id === id), two = n => String(n).padStart(2, '0');
    const next = clean({ ...c, animals: c.animals.map(x => x.id === id ? { ...x, raised: r2(x.raised + q.got) } : x), sponsor: { ...c.sponsor, used: r2(c.sponsor.used + q.match) }, spare: r2(c.spare + q.spare), doubled: c.doubled + (q.match ? 1 : 0),
      gifts: [...c.gifts, { day: `${today.y}-${two(today.m)}-${two(today.d)}`, name: a.name, amount: q.amount, match: q.match }] });
    return { campaign: next, me: q.match ? { ...me, month: month(today) } : me, receipt: { ...q, id, before: a.raised / a.goal, after: r2(a.raised + q.got) / a.goal } };
  }
  // One change by the shelter. Changes are sent one by one, never as a whole copy, so they cannot wipe out a gift made meanwhile.
  function edit(c, op) {
    if (!op || typeof op !== 'object') return null;
    const v = op.value, n = { ...c }, isNum = (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v)), line = m => str(typeof v === 'object' ? '' : v, m);
    if (op.do === 'shelter') n.shelter = line(60);
    else if (op.do === 'sponsor') {
      if (op.field === 'name') n.sponsor = { ...c.sponsor, name: line(60) };
      else if (!isNum) return null;
      else if (op.field === 'cap') n.sponsor = { ...c.sponsor, cap: Number(v) };
      else if (op.field === 'budget') n.sponsor = { ...c.sponsor, budget: Math.max(Number(v), c.sponsor.used) }; // what is spent stays spent
      else return null;
    } else if (op.do === 'add') {
      if (c.animals.length >= MAX_ANIMALS) return null;
      n.seq = c.seq + 1; n.animals = [...c.animals, { id: 'a' + n.seq, name: line(40), kind: 'dog', need: '', goal: 100, raised: 0 }];
    } else {
      const a = c.animals.find(x => x.id === op.id), b = { ...a }; if (!a) return null;
      if (op.do === 'del') { n.animals = c.animals.filter(x => x !== a); return clean(n); }
      if (op.do !== 'animal') return null;
      if (op.field === 'name') b.name = line(40);
      else if (op.field === 'need') b.need = line(80);
      else if (op.field === 'kind' && KINDS.includes(v)) b.kind = v;
      else if (op.field === 'photo' && (v === '' || (typeof v === 'string' && PHOTO.test(v)))) b.photo = v;
      else if (op.field === 'goal' && isNum) { b.goal = num(v, 1, 1e6, a.goal); if (a.raised > b.goal) { n.spare = r2(c.spare + a.raised - b.goal); b.raised = b.goal; } }
      // `was` is the number the shelter saw. Only the difference is applied, so gifts that arrived meanwhile stay.
      else if (op.field === 'raised' && isNum) b.raised = r2(a.raised + Number(v) - num(op.was, 0, 1e6, a.raised));
      else return null;
      if (DRAWN.test(a.photo) && (b.name !== a.name || b.kind !== a.kind)) b.photo = ''; // another animal must not get an invented one's face
      n.animals = c.animals.map(x => x === a ? b : x);
    }
    return clean(n);
  }
  const nice = v => v < 7.5 ? 5 : v < 100 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10;
  function amounts(last) { const b = num(last, 5, MAX_GIFT, 30); return [...new Set([nice(b / 2), b, Math.min(MAX_GIFT, nice(b * 2))])].sort((x, y) => x - y); }
  // Start with an animal whose need is big enough for this gift; the donor is free to pick another.
  function suggest(c, amount) { const open = c.animals.filter(a => !full(a)); return open.find(a => left(a) >= amount) || [...open].sort((a, b) => left(b) - left(a))[0] || null; }

  // The link in a letter: the fundraiser, the animal's news, the last amount, the language. No name, no contact.
  const FUND = /^[a-z0-9]{12}$/, SECRET = /^[A-Za-z0-9_-]{32}$/;
  const link = ({ fund, animal, kind, amount, lang, example }) => { const p = new URLSearchParams(); if (fund) p.set('f', fund); if (animal) { p.set('n', animal); p.set('k', kind); } if (amount) p.set('s', amount); if (lang) p.set('l', lang); if (example) p.set('e', 1); return 'give.html#' + p; };
  function readLink(hash) { const p = new URLSearchParams(String(hash || '').replace(/^#/, '')), k = p.get('k'); const known = k === 'home' || k === 'well'; return { fund: FUND.test(p.get('f')) ? p.get('f') : '', animal: known ? str(p.get('n'), 40).trim() : '', kind: known ? k : '', example: p.get('e') === '1', amount: num(p.get('s') ?? '', 5, MAX_GIFT, null), lang: ['ru', 'en'].includes(p.get('l')) ? p.get('l') : '' }; }

  const KEY = 'pass-the-bowl/campaign', ME = 'pass-the-bowl/me', memory = {};
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return memory[k] ? JSON.parse(memory[k]) : null; } };
  const write = (k, v) => { v = JSON.stringify(v); try { localStorage.setItem(k, v); return true; } catch { memory[k] = v; return false; } };
  const store = { KEY, load: () => clean(read(KEY) || example()), save: c => write(KEY, c), me: () => { const m = read(ME); return { month: m && typeof m.month === 'string' ? m.month : '' }; }, saveMe: m => write(ME, m),
    reset() { for (const k of [KEY, ME]) { delete memory[k]; try { localStorage.removeItem(k); } catch { /* storage is off */ } } } };

  // Which shared fundraiser this browser may edit. No network here: the page with the donor table reads it to put links into letters.
  const shared = { KEY: 'pass-the-bowl/share', ok: s => !!s && FUND.test(s.id) && SECRET.test(s.key), get() { const s = read(this.KEY); return this.ok(s) ? { id: s.id, key: s.key } : null; }, set(s) { return write(this.KEY, { id: s.id, key: s.key }); },
    forget() { delete memory[this.KEY]; try { localStorage.removeItem(this.KEY); } catch { /* storage is off */ } } };

  g.Campaign = { example, drawn: v => DRAWN.test(v), blank, clean, left, full, quote, give, edit, amounts, suggest, link, readLink, say, store, shared, r2, MAX_GIFT, MAX_ANIMALS };
  if (typeof module !== 'undefined') module.exports = g.Campaign;
})(typeof window !== 'undefined' ? window : globalThis);
