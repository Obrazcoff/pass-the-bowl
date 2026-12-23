// Drives a clean Edge with real mouse events: letters -> step 1 in a new tab -> back to the letters.
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const [base, dir] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms)), port = 9334;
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
  const shot = async (p, name) => { const r = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(join(dir, name), Buffer.from(r.result.data, 'base64')); };
  const a = await attach((await list())[0]); await a.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await a.send('Page.navigate', { url: base + '/fund.html' }); await wait(1500); await a.click('#make'); const url = await a.js(`document.querySelector('.url').textContent`); console.log('link ready:', /give\.html#f=\w+/.test(url));
  const v = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl, ws = new WebSocket(v); await new Promise(r => ws.onopen = r); let n = 0; const got = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); got.get(m.id)?.(m); }; const br = (method, params) => new Promise(r => { got.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const ctx = (await br('Target.createBrowserContext', {})).result.browserContextId, id = (await br('Target.createTarget', { url: 'about:blank', browserContextId: ctx })).result.targetId; await wait(500);
  const d = await attach((await list()).find(t => t.id === id)); await d.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await d.send('Page.navigate', { url }); await wait(2000); await shot(d, 'donor1.jpg');
  console.log('donor sees:', await d.js(`[document.querySelector('h1').textContent, document.querySelector('#payto').textContent, document.querySelector('#pay').textContent].join(' | ')`));
  await d.click('#pay'); await wait(800); await shot(d, 'donor2.jpg'); console.log('after:', await d.js(`document.querySelector('h1').textContent`));
  let seen = ''; for (let i = 0; i < 24 && !/RM/.test(seen); i++) { await wait(500); seen = await a.js(`document.querySelector('#gifts').innerText.replace(/\\s+/g, ' ')`); } console.log('shelter sees by itself:', seen); await a.js('scrollTo(0,0)'); await shot(a, 'shelter.jpg');
  await d.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false }); await d.send('Page.reload'); await wait(1800); await shot(d, 'donor3.jpg');
  await a.js(`document.querySelector('#f-extra').open = true`); await a.click('#close'); await a.click('#close'); console.log('closed:', await a.js(`document.querySelector('h1').textContent`));
} catch (e) { console.log('FAILED', e.message); } finally { edge.kill(); process.exit(); }
