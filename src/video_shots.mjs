// The screens for the video: walks the live site in a clean Edge with real clicks and saves what is on screen before and after each one,
// with the place of the click. src/video_build.py puts them on a timeline and draws the pointer.
// node --experimental-websocket src/video_shots.mjs https://bowl.nova01.click video/shots <temporary folder>
import { spawn } from 'node:child_process'; import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const [base, dir, tmp] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), port = 9336; mkdirSync(dir, { recursive: true });
const WIDE = { width: 1280, height: 800, deviceScaleFactor: 1.5, mobile: false }, PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, WHO = process.env.WHO || 'Nurul Yusof', clicks = {};
const edge = spawn(process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--lang=en-US', '--accept-lang=en-US', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmp, 'edge-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const list = async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page');
function wire(ws) { let n = 0; const got = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { got.get(m.id)(m); got.delete(m.id); } }; return (method, params = {}) => new Promise(r => { got.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }); }
const open = async url => { const ws = new WebSocket(url); await new Promise(r => ws.onopen = r); return wire(ws); };
async function attach(t, view) {
  const send = await open(t.webSocketDebuggerUrl); await send('Emulation.setDeviceMetricsOverride', view); await send('Emulation.setLocaleOverride', { locale: 'en-US' });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const front = () => send('Page.bringToFront');
  const at = sel => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const shot = async name => { await front(); await js('document.activeElement?.blur(); Promise.all([...document.images].map(i => i.decode().catch(() => {})))'); await wait(120); const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 93 }); writeFileSync(join(dir, name + '.jpg'), Buffer.from(r.result.data, 'base64')); };
  // saves the screen as it is, then clicks what is really there
  const press = async (name, sel, then = 900) => { const p = await at(sel), h = view.height; if (p[1] < 0 || p[1] > h) throw new Error(`${name}: ${sel} is out of sight at ${p}`); await shot(name); clicks[name] = p.map(Math.round); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] }); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await wait(then); };
  const roll = async (name, to, n) => { const from = await js('scrollY'), end = await js(`(${to})`); for (let i = 0; i <= n; i++) { const k = i / n, e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; await js(`scrollTo({ top: ${from + (end - from) * e}, behavior: 'instant' })`); await shot(`${name}-${String(i).padStart(2, '0')}`); } };
  // one part of the page three times larger, for a close-up; its place on the screen goes to clicks.json
  const big = async (name, sel) => { await send('Emulation.setDeviceMetricsOverride', { ...view, height: 1000, deviceScaleFactor: 3 }); await wait(250); clicks[name] = await js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`); await shot(name); await send('Emulation.setDeviceMetricsOverride', view); await wait(250); };
  const go = async url => { await send('Page.navigate', { url }); await wait(1800); };
  return { send, js, press, shot, roll, big, go, front };
}
let a, f, done = false;
setTimeout(() => { console.log('STUCK: gave up'); finish(); }, 90000).unref();
async function finish() {
  if (done) return; done = true; setTimeout(() => { console.log('NOT CLOSED: the trial fundraiser may still be open'); edge.kill(); process.exit(1); }, 9000);
  try { const k = f || a; await k.front(); if (!f) await k.go(base + '/fund.html'); await k.js(`document.querySelector('#f-extra').open = true`); for (let i = 0; i < 2; i++) { await k.js(`document.querySelector('#close')?.click()`); await wait(900); } console.log('closed:', await k.js(`document.querySelector('h1').textContent`)); } catch (e) { console.log('NOT CLOSED', e.message); }
  writeFileSync(join(dir, 'clicks.json'), JSON.stringify(clicks)); edge.kill(); process.exit();
}
try {
  for (let i = 0; i < 40; i++) { try { await list(); break; } catch { await wait(250); } }
  a = await attach((await list())[0], WIDE); await a.go(base + '/fund.html'); await a.press('fund-1', '#make', 1500); await a.js('scrollTo(0, 0)');
  const br = await open((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl), tab = async p => { const id = (await br('Target.createTarget', { url: 'about:blank', ...p })).result.targetId; await wait(400); return (await list()).find(t => t.id === id); };
  await a.press('fund-2', '.next a', 1800); console.log('step 2:', await a.js('location.href.replace(/^.*\\//, "")'));
  await a.press('table-1', '#sample'); await a.js('scrollTo(0, 0)'); await a.press('table-2', '.next a'); await a.js('scrollTo(0, 0)'); await a.shot('list-1');
  const row = `[...document.querySelectorAll('.row')].find(e => e.querySelector('b').textContent === ${JSON.stringify(WHO)} && /RM\\s30$/.test(e.querySelector(':scope > b').textContent.trim()))`; await a.js(`${row}.id = 'who'`);
  await a.roll('list-roll', `document.querySelector('#who').getBoundingClientRect().top + scrollY - 330`, 22); await a.js(`${row}.id = 'who'`); await a.press('list-2', '#who'); await a.big('msg-1', '#msg');
  await a.press('list-3', '#f-why summary', 500); await a.big('msg-2', '#msg'); await a.press('list-4', '#copy', 500); await a.shot('list-5');
  const text = await a.js(`document.querySelector('#bub').textContent`), url = text.match(/https?:\S+/)?.[0]; console.log('letter:', text.replace(/\s+/g, ' ').replace(/f=\w+/, 'f=…')); console.log('why:', await a.js(`document.querySelector('#f-why').innerText`)); writeFileSync(join(dir, 'letter.txt'), text.replace(/f=\w+/, 'f=…'));
  f = await attach(await tab({}), WIDE); await f.go(base + '/fund.html'); await f.shot('gift-0');
  const d = await attach(await tab({ browserContextId: (await br('Target.createBrowserContext')).result.browserContextId }), PHONE); await d.go(url); await d.press('phone-1', '#pet-' + await d.js(`[...document.querySelectorAll('[data-pet]')].find(e => e.textContent.includes('Bruno')).dataset.pet`), 500);
  await d.js('scrollTo(0, 0)'); await d.roll('phone-roll', `document.documentElement.scrollHeight - innerHeight - 130`, 12); await d.press('phone-2', '#pay', 1500); await d.js('scrollTo(0, 0)'); await d.shot('phone-3'); console.log('donor:', await d.js(`document.querySelector('#app').innerText.replace(/\\s+/g, ' ')`));
  await f.front(); let seen = ''; for (let i = 0; i < 24 && !/RM/.test(seen); i++) { await wait(400); seen = await f.js(`document.querySelector('#gifts').innerText.replace(/\\s+/g, ' ')`); } console.log('shelter sees:', seen); await f.js('scrollTo(0, 0)'); await f.shot('gift-1');
} catch (e) { console.log('FAILED', e.message); }
await finish();
