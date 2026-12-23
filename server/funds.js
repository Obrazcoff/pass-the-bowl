// Shared fundraisers: one small file each, written to disk before anyone hears "done".
// The money rules are the same ones the pages use (app/campaign.js). No names, contacts or IP addresses are stored.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { createHash, randomBytes, randomInt, timingSafeEqual } = require('node:crypto');
const Campaign = require('../app/campaign.js');

const ID = /^[a-z0-9]{12}$/, REQ = /^[a-f0-9]{32}$/, PHOTO = /^([a-z0-9]{12})-[a-f0-9]{16}\.(jpg|png|webp)$/, DAY = 864e5;
const sha = (...v) => createHash('sha256').update(v.join('\n')).digest('hex');
const newId = () => Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36)]).join('');
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Write aside, flush, then swap: after a power cut there is either the old file or the new one, never half of it.
function writeSafe(file, data) {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`, fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  for (let i = 0; ; i++) {
    try { return fs.renameSync(tmp, file); }
    catch (e) { if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { fs.rmSync(tmp, { force: true }); throw e; } pause(20 * (i + 1)); } // Windows: an antivirus may hold the file for a moment
  }
}
// The first bytes must match the declared type.
function decodePhoto(url) {
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(url), b = m && Buffer.from(m[2], 'base64'); if (!b || b.length < 16) return null;
  const ok = { jpeg: b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, png: b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), webp: b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' }[m[1]];
  return ok ? { data: b, ext: m[1] === 'jpeg' ? 'jpg' : m[1] } : null;
}

class Funds {
  // zone: hours from UTC, so that "this month" and "today" follow Malaysia's clock.
  constructor({ dir, now = Date.now, zone = 8, max = 200, keepDays = 60, log = console.warn }) {
    Object.assign(this, { dir, photos: path.join(dir, 'photos'), now, zone, max, keepDays, log, all: new Map() });
    fs.mkdirSync(this.photos, { recursive: true });
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.tmp')) { fs.rmSync(path.join(dir, f), { force: true }); continue; }
      const id = f.slice(0, -5); if (!f.endsWith('.json') || !ID.test(id)) continue;
      try { const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (r.id !== id || !/^[a-f0-9]{64}$/.test(r.key)) throw new Error('wrong content'); r.campaign = Campaign.clean(r.campaign); this.all.set(id, r); }
      catch (e) { log(`Skipped ${f}: ${e.message}`); } // one broken file must not stop the others
    }
    this.expire();
  }
  file(id) { return path.join(this.dir, id + '.json'); }
  today() { const d = new Date(this.now() + this.zone * 36e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
  month() { const t = this.today(); return `${t.y}-${t.m}`; }
  // Nothing in memory changes until the disk has the new version.
  save(r) { r = { ...r, rev: r.rev + 1, touched: this.now() }; writeSafe(this.file(r.id), JSON.stringify(r)); this.all.set(r.id, r); return r; }
  person(id, token) { return token ? sha('person', id, token).slice(0, 24) : ''; }
  me(r, token) { const month = this.month(); return { month: token && r.month === month && r.people.includes(this.person(r.id, token)) ? month : '' }; }
  may(r, key) { return typeof key === 'string' && timingSafeEqual(Buffer.from(sha('key', key), 'hex'), Buffer.from(r.key, 'hex')); }
  // Donors do not get the list of gifts; the shelter does.
  view(r, token, full) { const { gifts, ...rest } = r.campaign; return { rev: r.rev, today: this.today(), campaign: full ? r.campaign : { ...rest, gifts: [] }, me: this.me(r, token) }; }

  storePhoto(id, url) {
    if (!url) return ''; if (Campaign.drawn(url)) return url; const own = /^p\/(.+)$/.exec(url);
    if (own) return PHOTO.exec(own[1])?.[1] === id && fs.existsSync(path.join(this.photos, own[1])) ? url : '';
    const p = decodePhoto(url); if (!p) return '';
    const name = `${id}-${sha(p.data.toString('latin1')).slice(0, 16)}.${p.ext}`, f = path.join(this.photos, name); if (!fs.existsSync(f)) writeSafe(f, p.data);
    return 'p/' + name;
  }
  dropPhotos(id, keep = []) { for (const f of fs.readdirSync(this.photos)) if (PHOTO.exec(f)?.[1] === id && !keep.includes('p/' + f)) fs.rmSync(path.join(this.photos, f), { force: true }); }
  photo(name) { return PHOTO.test(name) ? path.join(this.photos, name) : null; }

  create(input) {
    if (this.all.size >= this.max) return { status: 507, error: 'full' };
    const id = newId(), key = randomBytes(24).toString('base64url'), c = Campaign.clean(input);
    for (const a of c.animals) a.photo = this.storePhoto(id, a.photo);
    const r = this.save({ v: 1, id, key: sha('key', key), rev: 0, month: '', people: [], done: [], campaign: c });
    return { status: 201, id, key, ...this.view(r, '', true) };
  }
  get(id, { token = '', key, rev } = {}) {
    let r = this.all.get(id); if (!r) return { status: 404, error: 'gone' };
    const full = key !== undefined; if (full && !this.may(r, key)) return { status: 403, error: 'key' };
    if (full && this.now() - r.touched > DAY) { r = { ...r, touched: this.now() }; writeSafe(this.file(id), JSON.stringify(r)); this.all.set(id, r); } // the shelter still looks at it: keep it
    return rev === r.rev ? { status: 204 } : { status: 200, ...this.view(r, token, full) };
  }
  // `match` and `got` are what the donor saw. If they are no longer true, nothing is taken and the page shows the new numbers.
  give(id, { animal, amount, match, got, req } = {}, token) {
    const r = this.all.get(id); if (!r) return { status: 404, error: 'gone' };
    if (!REQ.test(req) || !token || typeof amount !== 'number') return { status: 400, error: 'bad' };
    const seen = r.done.find(x => x.req === req); if (seen) return { status: 200, receipt: seen.receipt, ...this.view(r, token) }; // the same gift sent twice
    const today = this.today(), me = this.me(r, token), q = Campaign.quote(r.campaign, animal, amount, today, me);
    if (!q || q.match !== match || q.got !== got) return { status: 409, error: 'changed', ...this.view(r, token) };
    const g = Campaign.give(r.campaign, animal, amount, today, me), month = this.month(), people = r.month === month ? r.people : [];
    const n = this.save({ ...r, month, people: q.match ? [...people, this.person(id, token)] : people, done: [...r.done.slice(-299), { req, receipt: g.receipt }], campaign: g.campaign });
    return { status: 200, receipt: g.receipt, ...this.view(n, token) };
  }
  edit(id, key, op) {
    const r = this.all.get(id); if (!r) return { status: 404, error: 'gone' }; if (!this.may(r, key)) return { status: 403, error: 'key' };
    if (op?.do === 'animal' && op.field === 'photo' && r.campaign.animals.some(a => a.id === op.id)) { const url = typeof op.value === 'string' ? this.storePhoto(id, op.value) : ''; if (op.value && !url) return { status: 400, error: 'photo' }; op = { ...op, value: url }; }
    const c = Campaign.edit(r.campaign, op); if (!c) return { status: 400, error: 'bad' };
    const n = this.save({ ...r, campaign: c }); if (op.do === 'del' || op.field === 'photo') this.dropPhotos(id, c.animals.map(a => a.photo));
    return { status: 200, ...this.view(n, '', true) };
  }
  close(id, key) {
    const r = this.all.get(id); if (!r) return { status: 404, error: 'gone' }; if (!this.may(r, key)) return { status: 403, error: 'key' };
    this.remove(id); return { status: 200, closed: true };
  }
  remove(id) { fs.rmSync(this.file(id), { force: true }); this.all.delete(id); this.dropPhotos(id); }
  expire() { for (const r of [...this.all.values()]) if (this.now() - r.touched > this.keepDays * DAY) this.remove(r.id); }
}
module.exports = { Funds, writeSafe };
