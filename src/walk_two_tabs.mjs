// Drives a clean Edge with real mouse events: letters -> step 1 in a new tab -> back to the letters.
import { spawn } from 'node:child_process'; import { mkdtempSync } from 'node:fs'; import { join } from 'node:path';
const [base, dir] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), port = 9333;
const edge = spawn(process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(dir, 'edge-'))}`, '--no-first-run', '--window-size=1366,768', 'about:blank'], { stdio: 'ignore' });
const list = async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page');
async function attach(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const wait4 = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait4.get(m.id)(m); wait4.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { wait4.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); return r.result.exceptionDetails ? 'ERROR ' + r.result.exceptionDetails.exception?.description : r.result.result.value; };
  const click = async sel => { const p = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', clickCount: 1 }); await wait(1200); };
  return { send, js, click };
}
try {
  for (let i = 0; i < 40; i++) { try { await list(); break; } catch { await wait(250); } }
  const a = await attach((await list())[0]); await a.send('Page.navigate', { url: base + '/index.html' }); await wait(1500);
  await a.click('#demo'); console.log('letters:', await a.js(`location.hash + ' ' + document.querySelector('#left').textContent`));
  await a.click('#note a'); let tabs = await list(); console.log('tabs:', tabs.map(t => t.url.replace(base, '')).join(' , '));
  const f = await attach(tabs.find(t => t.url.includes('fund.html'))); console.log('step 1 opener:', await f.js(`String(!!window.opener) + ' name=' + window.name`)); await f.click('#make'); await wait(1200);
  console.log('step 1 next button:', await f.js(`document.querySelector('.next').innerText.replace(/\\s+/g, ' ')`));
  await f.click('.next a'); tabs = await list(); console.log('tabs after:', tabs.map(t => t.url.replace(base, '')).join(' , ')); console.log('first tab still has the table:', await a.js(`location.hash + ' ' + document.querySelector('#left')?.textContent + ' visible=' + document.visibilityState`));
  console.log('letter has the link:', await a.js(`/give\\.html#f=/.test(document.querySelector('#bub')?.textContent)`));
  if (await f.js(`!!document.querySelector('#f-extra')`)) { await f.js(`document.querySelector('#f-extra').open = true`); await f.click('#close'); await f.click('#close'); console.log('closed:', await f.js(`document.querySelector('h1').textContent`)); }
} catch (e) { console.log('FAILED', e.message); } finally { edge.kill(); process.exit(); }
