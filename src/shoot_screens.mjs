// Takes the submission screenshots of the live site in a clean Edge, in English, walking the real path with real mouse events.
// node --experimental-websocket src/shoot_screens.mjs https://bowl.nova01.click screens <folder for the browser's temporary profile>
import { spawn } from 'node:child_process'; import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const [base, dir, tmp] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), port = 9335; mkdirSync(dir, { recursive: true });
setTimeout(() => { console.log('STUCK: gave up after 80 s'); finish(); }, 80000).unref();
let f; const WIDE = { width: 1280, height: 860, deviceScaleFactor: 2, mobile: false }, PHONE = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true };
const edge = spawn(process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--lang=en-US', '--accept-lang=en-US', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmp, 'edge-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const list = async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page');
function wire(ws) { let n = 0; const got = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { got.get(m.id)(m); got.delete(m.id); } }; return (method, params = {}) => new Promise(r => { got.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }); }
const open = async url => { const ws = new WebSocket(url); await new Promise(r => ws.onopen = r); return wire(ws); };
async function attach(t, view) {
  const send = await open(t.webSocketDebuggerUrl); await send('Emulation.setDeviceMetricsOverride', view); await send('Emulation.setLocaleOverride', { locale: 'en-US' });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  const click = async sel => { await send('Page.bringToFront'); const p = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 }); await wait(1200); };
  // bringToFront: a tab behind another one never paints, so its picture would never come
  const shot = async (name, top = true, to = dir) => { await send('Page.bringToFront'); if (top) await js('scrollTo(0, 0)'); await js('document.activeElement?.blur()'); await js('Promise.all([...document.images].map(i => i.decode().catch(() => {})))'); await wait(400); const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(to, name + '.png'), Buffer.from(r.result.data, 'base64')); console.log('saved', name, '| lang', await js('document.documentElement.lang'), '| overflow', await js('document.documentElement.scrollWidth - innerWidth')); };
  const go = async url => { await send('Page.navigate', { url }); await wait(2000); };
  return { send, js, click, shot, go };
}
try {
  for (let i = 0; i < 40; i++) { try { await list(); break; } catch { await wait(250); } }
  const a = await attach((await list())[0], WIDE); await a.go(base + '/index.html'); await a.shot('1-start');
  await a.click('#demo'); await a.click('#note a'); f = await attach((await list()).find(t => t.url.includes('fund.html')), WIDE); await wait(800); await f.shot('2-animals');
  await f.click('#make'); await wait(1500); await a.js('dispatchEvent(new Event("focus"))'); await wait(500); await a.click('.row:has(i.own)'); await a.shot('4-messages'); // the first person who helped an animal that has news
  // the donor on the phone gave a usual amount last time, not one of the largest
  const who = await a.js(`(() => { const rows = [...document.querySelectorAll('.row')].filter(e => e.querySelector('i.own')), rm = e => Number(e.querySelector(':scope > b').textContent.replace(/[^\\d.]/g, '')); const e = rows.filter(e => rm(e) >= 25).sort((a, b) => rm(a) - rm(b))[0]; e.id = 'usual'; return e.innerText.replace(/\\s+/g, ' ') + ' | personal rows ' + rows.length; })()`); console.log('donor on the phone:', who);
  await a.click('#usual'); const text = await a.js(`document.querySelector('#bub').textContent`), url = text.match(/https?:\S+/)?.[0]; console.log('letter:', text.replace(/\s+/g, ' ').replace(/f=\w+/, 'f=…'));
  await a.click('a[href="#donors"]'); await a.shot('3-donors');
  const br = await open((await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl), ctx = (await br('Target.createBrowserContext')).result.browserContextId, id = (await br('Target.createTarget', { url: 'about:blank', browserContextId: ctx })).result.targetId; await wait(500);
  const d = await attach((await list()).find(t => t.id === id), PHONE); await d.go(url); await d.shot('phone-1', true, tmp); await d.js('scrollTo(0, document.documentElement.scrollHeight)'); await wait(300); await d.shot('phone-2', false, tmp);
  await d.click('#pay'); await wait(800); await d.shot('phone-3', true, tmp);
  // the shelter's page asks the server only while someone looks at it
  await f.send('Page.bringToFront'); let seen = ''; for (let i = 0; i < 24 && !/RM/.test(seen); i++) { await wait(500); seen = await f.js(`document.querySelector('#gifts').innerText.replace(/\\s+/g, ' ')`); } console.log('shelter sees:', seen); await f.shot('6-gift-arrives');
  await d.send('Emulation.setDeviceMetricsOverride', WIDE); await d.send('Page.navigate', { url: 'about:blank' }); await wait(500); const pic = i => 'data:image/png;base64,' + readFileSync(join(tmp, `phone-${i}.png`)).toString('base64');
  await d.js(`document.documentElement.lang = 'en'; document.body.style.cssText = 'margin:0;background:#1d43b0;height:100vh;display:flex;align-items:center;justify-content:space-evenly;font:600 21px "Segoe UI",sans-serif;color:#fff;text-align:center'; document.body.innerHTML = ${JSON.stringify([['News first, then who needs help'], ['The sponsor’s share is on view'], ['The bowl moves on']].map(([say], i) => `<figure style="margin:0"><img src="${pic(i + 1)}" style="display:block;height:744px;border-radius:26px;box-shadow:0 0 0 7px #14213f"><figcaption style="margin-top:22px">${i + 1}. ${say}</figcaption></figure>`).join(''))}; ''`); await wait(300); await d.shot('5-donor-phone');
} catch (e) { console.log('FAILED', e.message); } finally { await finish(); }
async function finish() {
  setTimeout(() => { console.log("NOT CLOSED: the trial fundraiser may still be open"); edge.kill(); process.exit(1); }, 12000);
  try { await f.js(`document.querySelector('#f-extra').open = true`); await f.click('#close'); await f.click('#close'); console.log('closed:', await f.js(`document.querySelector('h1').textContent`)); } catch (e) { console.log('NOT CLOSED', e.message); }
  edge.kill(); process.exit();
}
