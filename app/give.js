// The donor page: good news, "who gets the bowl next?", a trial payment, a thank-you.
// With a fundraiser number in the link, the numbers come from the server and are the same for everyone. Without it this is a private trial.
{
'use strict';
const T = {
ru: { brand: 'Передай миску', loc: 'ru',
  home: n => `${n} уже дома!`, well: n => `${n} снова в порядке!`, newsP: 'Вы помогли, когда это было нужно.', gen: 'Вы уже помогали нашим животным', genP: 'Спасибо, мы это помним.',
  h: 'Кому передать миску дальше?', hGen: 'Кому вы хотите помочь?', how: 'Сколько подарить?', rest: v => `, остальным животным ${v}`, of: (a, b) => `${a} из\u00a0${b}`, done: 'собрано', other: 'Другая сумма',
  you: 'Вы', adds: s => `${s} добавит`, once: 'Удвоение в этом месяце уже было', empty: 'Бюджет спонсора исчерпан', enough: 'Вашего подарка хватает, удваивать не нужно', gets: n => `Получит ${n}`,
  closes: n => `Этого хватит, счёт ${n} будет закрыт.`, stays: (n, l) => `Останется собрать ${l}.`, spare: s => `${s} сверх нужного пойдут на корм и лечение остальных животных.`,
  pay: v => v ? `Подарить ${v}` : 'Подарить', trial: 'Это пробная страница: деньги не списываются.', stop: 'Не хотите таких писем? Ответьте на письмо словом «стоп».', bad: 'Введите сумму от 1 до 10 000.',
  now: n => `Спасибо! Миска теперь у ${n}`, full: 'Вся сумма собрана!', more: l => `Осталось собрать ${l}.`, thanks: (a, m, s) => m ? `Ваши ${a} и ${m} от спонсора (${s}) уже считаются.` : `Ваши ${a} уже считаются.`, news: 'Когда будет хорошая новость, приют напишет вам один раз.',
  share: 'Позвать друга', again: 'Помочь ещё', shareText: n => `Миска теперь у ${n}. Кому её передать дальше?`, copied: 'Ссылка скопирована',
  allH: 'Все миски полны!', allP: 'Сейчас собрано всё, что было нужно. Спасибо! Приют напишет, когда миска снова освободится.', foot: (s, all) => `${s ? s + '. ' : ''}Пробная версия: деньги не списываются${all ? '' : ', подарки видны только в этом браузере'}.`, drawn: 'Животные в примере придуманы, картинки нарисовал ИИ.',
  load: 'Открываем сбор…', failH: 'Сбор не открылся', failP: 'Похоже, пропала связь.', retry: 'Попробовать ещё раз', goneH: 'Этот сбор закрыт', goneP: 'Спасибо, что хотели помочь. Напишите приюту, он подскажет, кому сейчас нужна миска.',
  sending: 'Передаём…', changed: 'Пока вы выбирали, суммы изменились. Проверьте их и нажмите ещё раз.', noNet: 'Нет связи. Нажмите ещё раз, второй раз подарок не посчитается.', slow: 'Слишком много подарков подряд. Подождите несколько минут.', oops: 'Не получилось. Попробуйте ещё раз.' },
en: { brand: 'Pass the Bowl', loc: 'en',
  home: n => `${n} is home now!`, well: n => `${n} is well again!`, newsP: 'You helped when it mattered.', gen: 'You have helped our animals before', genP: 'Thank you, we remember it.',
  h: 'Who should get the bowl next?', hGen: 'Who would you like to help?', how: 'How much to give?', rest: v => `, the other animals ${v}`, of: (a, b) => `${a} of\u00a0${b}`, done: 'funded', other: 'Other amount',
  you: 'You', adds: s => `${s} adds`, once: 'Already doubled this month', empty: 'The sponsor’s budget is used up', enough: 'Your gift is enough, no doubling needed', gets: n => `${n} gets`,
  closes: n => `That is enough: ${n}’s bill will be covered.`, stays: (n, l) => `${l} will still be needed.`, spare: s => `${s} above the need goes to food and care for the other animals.`,
  pay: v => v ? `Give ${v}` : 'Give', trial: 'This is a trial page: no money is taken.', stop: 'Rather not get these messages? Reply “stop” to the message.', bad: 'Enter an amount from 1 to 10,000.',
  now: n => `Thank you! ${n} has the bowl now`, full: 'Fully funded!', more: l => `${l} still to go.`, thanks: (a, m, s) => m ? `Your ${a} and ${m} from the sponsor (${s}) are counted.` : `Your ${a} is counted.`, news: 'When there is good news, the shelter will write to you once.',
  share: 'Invite a friend', again: 'Help another', shareText: n => `${n} has the bowl now. Who gets it next?`, copied: 'Link copied',
  allH: 'Every bowl is full!', allP: 'Everything that was needed is funded. Thank you! The shelter will write when a bowl is free again.', foot: (s, all) => `${s ? s + '. ' : ''}Trial version: no money is taken${all ? '' : ', and gifts are visible only in this browser'}.`, drawn: 'The example animals are invented, the pictures were drawn by AI.',
  load: 'Opening the fundraiser…', failH: 'The fundraiser did not open', failP: 'The connection seems to be down.', retry: 'Try again', goneH: 'This fundraiser is closed', goneP: 'Thank you for wanting to help. Write to the shelter, they will tell you who needs the bowl now.',
  sending: 'Passing…', changed: 'The amounts changed while you were choosing. Please check them and press again.', noNet: 'No connection. Press again, the gift will not be counted twice.', slow: 'Too many gifts in a row. Please wait a few minutes.', oops: 'That did not work. Please try again.' } };

const G = Campaign, { store, say: word } = G, esc = Art.esc, $ = s => document.querySelector(s), d = new Date(); let today = { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
let L = G.readLink(location.hash), c = store.load(), me = store.me(), receipt = null, net = null, sent = null, pick = null, amount = 30, options = [], custom = false;
let lang = L.lang || ((navigator.language || '').startsWith('ru') ? 'ru' : 'en');
const t = () => T[lang], rm = v => 'RM\u00a0' + Number(v).toLocaleString(t().loc, { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
function start() { options = G.amounts(L.amount); amount = L.amount || 30; custom = false; pick = G.suggest(c, amount)?.id || null; }

function newsBlock(x) {
  // Only a letter from the built-in example (e=1) shows a drawn animal: we do not know what a real Luna looks like.
  const k = L.example && { luna: 'luna-home', toby: 'toby-home', mimi: 'mimi-well' }[L.animal.toLowerCase()];
  const pic = k ? `<img src="${Art.src(`img/${k}.webp`)}" alt="">` : `<svg viewBox="-10 -30 320 210" aria-hidden="true">${Art.bowl('', 1)}</svg>`;
  return `<div class="home">${pic}<div><h2>${L.animal ? x[L.kind](esc(L.animal)) : x.gen}</h2><p>${L.animal ? x.newsP : x.genP}</p></div></div>`;
}
const progress = a => `<div class="pot" role="img" aria-label="${rm(a.raised)} / ${rm(a.goal)}"><div style="width:${a.raised / a.goal * 100}%"></div></div><p><b>${t().of(rm(a.raised), rm(a.goal))}</b>, ${esc(word(a.need, lang))}</p>`;
function sums(x, a) {
  const q = G.quote(c, a.id, amount, today, me); if (!q) return `<p class="bad" style="margin-top:14px">${x.bad}</p>`;
  const s = esc(word(c.sponsor.name, lang));
  return `<div class="sum"><div><span>${x.you}</span><b>${rm(q.amount)}</b></div>${q.why === 'none' ? '' : `<div><span>${q.why === 'ok' ? x.adds(s) : x[q.why]}</span><b>+ ${rm(q.match)}</b></div>`}<div class="t"><span>${x.gets(esc(a.name))}</span><span>${rm(q.got)}</span></div></div>
<p>${q.left <= 0 ? x.closes(esc(a.name)) : x.stays(esc(a.name), rm(q.left))}${q.spare ? ' ' + x.spare(rm(q.spare)) : ''}</p>`;
}
const payText = () => { const q = G.quote(c, pick, amount, today, me); return t().pay(q ? rm(q.amount) : ''); };
const payTo = () => { const q = G.quote(c, pick, amount, today, me); return q ? `${t().gets(c.animals.find(a => a.id === pick).name)} ${rm(q.got)}${q.spare ? t().rest(rm(q.spare)) : ''}` : t().bad; }; // on a phone the sum above may be out of sight
const pays = () => { $('#pay').textContent = payText(); $('#payto').textContent = payTo(); };
function choose(x) {
  const a = c.animals.find(v => v.id === pick);
  if (!a) return `<div class="empty"><h1>${x.allH}</h1><p>${x.allP}</p></div>`;
  return `<div class="two"><div class="scene${a.photo ? ' photo' : ''}">${Art.scene(a, a.raised / a.goal)}</div><div>${newsBlock(x)}<h1>${L.animal ? x.h : x.hGen}</h1>
<div class="pets">${c.animals.map(p => `<button data-pet="${p.id}" id="pet-${p.id}" aria-pressed="${p.id === pick}" ${G.full(p) ? 'disabled' : ''}>${Art.mini(p, G.full(p))}<b>${esc(p.name)}</b><small>${esc(word(p.need, lang))}<br>${G.full(p) ? x.done : x.of(rm(p.raised), rm(p.goal).slice(3))}</small></button>`).join('')}</div><h3>${x.how}</h3>
<div class="amt">${options.map(v => `<button data-amt="${v}" id="amt-${v}" aria-pressed="${!custom && v === amount}">${rm(v)}</button>`).join('')}<label class="fld"><span>${x.other}</span><input type="number" id="own" min="1" max="${G.MAX_GIFT}" step="1" inputmode="decimal" placeholder="RM" value="${custom ? amount || '' : ''}"></label></div>
<div id="sums" aria-live="polite">${sums(x, a)}</div><div class="paybar"><p class="onphone" id="payto">${esc(payTo())}</p><button class="go big" id="pay">${payText()}</button></div><p class="tiny" style="margin-top:12px">${x.trial}<br>${x.stop}</p></div></div>`;
}
function thanks(x) {
  const a = c.animals.find(v => v.id === receipt.id) || receipt.animal;
  return `<div class="two"><div class="scene${a.photo ? ' photo' : ''}">${Art.scene(a, receipt.after, receipt.before, true)}</div><div><h1 tabindex="-1" id="ty">${x.now(esc(a.name))}</h1><p class="lead">${receipt.left <= 0 ? x.full : x.more(rm(receipt.left))}</p>${progress(a)}
<p style="margin-top:18px">${x.thanks(rm(receipt.amount), receipt.match ? rm(receipt.match) : '', esc(word(c.sponsor.name, lang)))}${receipt.spare ? ' ' + x.spare(rm(receipt.spare)) : ''} ${x.news}</p><div class="acts" style="margin-top:22px"><button class="go" id="share">${x.share}</button><button class="sec" id="again">${x.again}</button></div><p class="tiny" style="margin-top:14px">${x.trial}</p></div></div>`;
}
// ---------- shared fundraiser ----------
function begin() { receipt = sent = null; net = L.fund ? { id: L.fund, rev: 0, state: Net.web ? 'load' : 'fail', busy: false } : null; if (!net) { c = store.load(); me = store.me(); start(); } draw(); if (net && Net.web) refresh(); }
const accept = r => { c = G.clean(r.campaign); me = r.me || {}; net.rev = r.rev; today = r.today; /* the server's calendar decides what "this month" is */ };
async function refresh() {
  const n = net, first = n.state !== 'ok'; if (n.busy) return; const r = await Net.view(n.id, n.rev); if (n !== net || n.busy) return;
  if (r.status === 200) { accept(r); n.state = 'ok'; if (first) { start(); draw(); } else update(); }
  else if (r.status === 404 && r.error === 'gone') { n.state = 'gone'; if (!receipt) draw(); }
  else if (r.status !== 204 && first) { n.state = 'fail'; draw(); }
}
// New numbers from elsewhere: keep the donor's choice and do not disturb typing.
function update() {
  if (receipt) return; const at = document.activeElement?.id;
  if (!c.animals.some(a => a.id === pick && !G.full(a))) { const own = custom && amount; start(); if (own) { amount = own; custom = true; } return draw(at && '#' + at); }
  if (at === 'own') { $('#sums').innerHTML = sums(t(), c.animals.find(v => v.id === pick)); pays(); } else draw(at && '#' + at);
}
async function payShared() {
  const n = net, x = t(), q = G.quote(c, pick, amount, today, me); if (!q) { say(x.bad); $('#own').focus(); return; } if (n.busy) return;
  // The same gift keeps its number until the server has answered, so pressing again after a lost connection cannot double it.
  const what = `${pick} ${q.amount}`; if (sent?.what !== what) sent = { what, gift: { animal: pick, amount: q.amount, match: q.match, got: q.got, req: Net.req() } };
  n.busy = true; const b = $('#pay'); b.disabled = true; b.textContent = x.sending; const r = await Net.give(n.id, sent.gift); n.busy = false; if (n !== net) return;
  if (r.status !== 0) sent = null;
  if (r.status === 200) { accept(r); receipt = { ...r.receipt, animal: c.animals.find(a => a.id === r.receipt.id) || { name: '', kind: 'other', need: '', goal: 1, raised: 1 } }; $('#say').className = 'hide'; draw('#ty'); scrollTo(0, 0); return; }
  if (r.status === 409) { accept(r); update(); say(x.changed); } else if (r.status === 404) { n.state = 'gone'; draw(); return; } else say(r.status === 0 ? x.noNet : r.status === 429 ? x.slow : x.oops);
  const p = $('#pay'); if (p) { p.disabled = false; p.textContent = payText(); }
}
const note = x => ({ load: `<div class="empty"><p>${x.load}</p></div>`, fail: `<div class="empty"><h1>${x.failH}</h1><p>${x.failP}</p><button class="go" id="retry">${x.retry}</button></div>`, gone: `<div class="empty"><h1>${x.goneH}</h1><p>${x.goneP}</p></div>` })[net?.state];

function draw(focus) {
  const x = t(); document.documentElement.lang = lang; document.title = x.brand; $('#logo').innerHTML = `<svg viewBox="0 0 300 165" aria-hidden="true">${Art.bowl('', 1)}</svg>${x.brand}`;
  for (const l of ['ru', 'en']) $('#l-' + l).setAttribute('aria-pressed', lang === l);
  const stop = !receipt && note(x); $('#app').innerHTML = receipt ? thanks(x) : stop || choose(x); $('#foot').textContent = x.foot(stop ? '' : word(c.shelter, lang), !!net) + (L.example || (!stop && c.animals.some(a => G.drawn(a.photo))) ? ' ' + x.drawn : ''); if (net?.busy && $('#pay')) { $('#pay').disabled = true; $('#pay').textContent = x.sending; } if (focus) $(focus)?.focus({ preventScroll: true });
}
let timer; function say(s) { const e = $('#say'); e.textContent = s; e.className = ''; clearTimeout(timer); timer = setTimeout(() => { e.className = 'hide'; }, 2500 + s.length * 40); }
async function share() {
  const a = receipt.animal, url = location.href.split('#')[0] + (net ? '#f=' + net.id : ''), text = t().shareText(a.name);
  if (navigator.share) try { return await navigator.share({ text, url }); } catch (e) { if (e.name === 'AbortError') return; }
  const all = `${text} ${url}`; try { await navigator.clipboard.writeText(all); } catch { const b = document.createElement('textarea'); b.value = all; document.body.append(b); b.select(); document.execCommand('copy'); b.remove(); }
  say(t().copied);
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'l-ru' || b.id === 'l-en') { lang = b.id.slice(2); draw(); }
  else if (b.dataset.pet) { pick = b.dataset.pet; draw('#pet-' + pick); }
  else if (b.dataset.amt) { amount = +b.dataset.amt; custom = false; draw('#amt-' + amount); }
  else if (b.id === 'retry') { net.state = 'load'; draw(); refresh(); }
  else if (b.id === 'pay' && net) payShared();
  else if (b.id === 'pay') {
    c = store.load(); me = store.me(); // the newest numbers: another tab may have given meanwhile
    const r = G.give(c, pick, amount, today, me); if (!r) { if (!c.animals.some(a => a.id === pick && !G.full(a))) { start(); draw(); } else { say(t().bad); $('#own').focus(); } return; }
    $('#say').className = 'hide'; c = r.campaign; me = r.me; receipt = { ...r.receipt, animal: c.animals.find(a => a.id === pick) }; store.save(c); store.saveMe(me); draw('#ty'); scrollTo(0, 0);
  } else if (b.id === 'again') { receipt = null; start(); draw(); scrollTo(0, 0); }
  else if (b.id === 'share') share();
});
document.addEventListener('input', e => {
  if (e.target.id !== 'own') return; custom = e.target.value !== ''; amount = custom ? Number(e.target.value) : L.amount || 30;
  $('#sums').innerHTML = sums(t(), c.animals.find(v => v.id === pick)); pays(); for (const b of document.querySelectorAll('[data-amt]')) b.setAttribute('aria-pressed', !custom && +b.dataset.amt === amount);
});
addEventListener('storage', e => { if (net || e.key !== store.KEY) return; c = store.load(); if (!receipt && !c.animals.some(a => a.id === pick && !G.full(a))) start(); if (document.activeElement?.id !== 'own') draw(); });
addEventListener('hashchange', () => { L = G.readLink(location.hash); if (L.lang) lang = L.lang; begin(); });
setInterval(() => { if (net?.state === 'ok' && !receipt && document.visibilityState === 'visible') refresh(); }, 8000);
document.addEventListener('visibilitychange', () => { if (net?.state === 'ok' && !receipt && document.visibilityState === 'visible') refresh(); });
begin();
}
