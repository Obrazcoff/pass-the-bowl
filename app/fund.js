// Step 1 for the shelter: the animals, the link for donors, the latest gifts.
// It starts as a private trial in this browser. "Get the link" puts a copy on our server; from then on every change and every gift goes there.
{
'use strict';
const T = {
ru: { brand: 'Передай миску', steps: ['Животные', 'Доноры', 'Письма'], here: 'Животные', loc: 'ru',
  foot: 'Ранняя версия: деньги не списываются. Таблица доноров на эту страницу не попадает.', drawn: 'Животные в примере придуманы, картинки нарисовал ИИ.',
  page: 'Открыть как донор', look: 'Посмотреть, что увидит донор', fh: 'Кому нужна помощь?', fl: 'Этих животных увидит донор, когда откроет ссылку из письма.', flEx: 'Сейчас здесь придуманный пример. Попробуйте с ним или впишите своих животных.', shelter: 'Название приюта',
  an: { name: 'Имя', kind: 'Кто это', need: 'На что собираем', goal: 'Нужно, RM', raised: 'Уже есть, RM' }, kindsA: { dog: 'собака', cat: 'кошка', other: 'другое' }, photo: 'Выбрать фото', noPhoto: 'Убрать фото', del: 'Удалить', add: 'Добавить животное', fresh: 'Новое животное', badPhoto: 'Это фото не удалось прочитать', photoBig: 'Фото не поместилось в память браузера',
  sh: n => n ? `Спонсор удваивает подарки: ${n}` : 'Добавить спонсора, который удваивает подарки', sn: 'Имя спонсора', sb: 'Весь бюджет, RM', sc: 'Не больше на человека, RM', nums: ['осталось в бюджете', 'удвоено подарков', 'сверх нужного, на корм и лечение'], used: (a, b) => `Потрачено ${a} из ${b}`,
  rulesH: 'Когда удвоения не будет', rules: ['Человек уже получил удвоение в этом месяце.', 'Бюджет спонсора кончился.', 'Подарка и так хватает на весь счёт.'], rulesP: 'Сейчас один человек это один браузер. Настоящую проверку сделает платёжная система, её пока нет.',
  gifts: 'Подарки', noGifts: 'Пока пусто. Подарок появится здесь сам.', plus: m => `+ ${m} от спонсора`, reset: 'Вернуть пример', resetDone: 'Снова пример', blank: 'Убрать пример и вписать своих', blankDone: 'Можно добавлять своих животных',
  offP: 'Список готов? На сервер уйдёт только то, что вписано на этой странице.', make: 'Получить ссылку для доноров', making: 'Создаём…', noServer: 'Ссылку для доноров можно получить, когда сайт открыт из интернета. Сейчас сервер не отвечает.',
  onH: 'Ссылка для доноров готова', onlyMe: 'Сбор создан, но виден только вам', try: 'Попробуйте сами: наведите камеру телефона на квадрат и подарите. Деньги не списываются.', tryHere: 'Попробуйте сами: откройте как донор и подарите. Деньги не списываются.', onP: 'Ссылка сама вставится в письма.', toDonors: 'Дальше: таблица доноров', toList: 'Вернуться к письмам', inTab: 'Письма открыты в соседней вкладке браузера. Вернитесь туда.', donors: 'Скопировать ссылку', edit: 'Животные в сборе', extra: 'Пустить коллегу или закрыть сбор', mate: 'Скопировать ссылку для коллеги', mateP: 'По ссылке для коллеги сбор можно менять, поэтому донорам её не отправляйте. Сохраните её: если очистить браузер, доступ останется только по ней.', local: 'Сервер запущен на этом компьютере, поэтому у доноров ссылка пока не откроется.', keep: 'Если 60 дней сюда не заходить и подарков нет, сбор удаляется.', close: 'Закрыть сбор', sure: 'Точно закрыть?', closed: 'Сбор закрыт, копия осталась в этом браузере', copied: 'Ссылка скопирована',
  lostNet: 'Нет связи с сервером. Показаны последние данные.', notSaved: 'Не сохранилось: нет связи. Попробуйте ещё раз.', refused: 'Такое значение не подходит', slow: 'Слишком много действий подряд. Подождите несколько минут.', full: 'На сервере закончилось место для новых сборов', oops: 'Не получилось. Попробуйте ещё раз.', load: 'Открываем сбор…', retry: 'Попробовать ещё раз',
  goneH: 'Этот сбор закрыт', goneP: 'Его закрыли, он удалился сам или ссылка неполная.', back: 'К моему пробному сбору',
  twoH: 'В этом браузере уже открыт другой общий сбор', twoP: 'Браузер помнит только один. Если открыть новый, прежний останется доступен по своей ссылке для коллеги. Скопируйте её сейчас.', twoCopy: 'Скопировать ссылку на прежний', twoNew: 'Открыть новый', twoOld: 'Оставить прежний' },
en: { brand: 'Pass the Bowl', steps: ['Animals', 'Donors', 'Messages'], here: 'Animals', loc: 'en',
  foot: 'Early version: no money is taken. The donor table never reaches this page.', drawn: 'The example animals are invented, the pictures were drawn by AI.',
  page: 'Open as a donor', look: 'See what the donor will see', fh: 'Who needs help?', fl: 'Donors see these animals when they open the link in your message.', flEx: 'These are invented examples. Try it with them, or write in your own animals.', shelter: 'Shelter name',
  an: { name: 'Name', kind: 'Animal', need: 'What it is for', goal: 'Needed, RM', raised: 'Raised, RM' }, kindsA: { dog: 'dog', cat: 'cat', other: 'other' }, photo: 'Choose a photo', noPhoto: 'Remove photo', del: 'Delete', add: 'Add an animal', fresh: 'New animal', badPhoto: 'This photo could not be read', photoBig: 'The photo did not fit in the browser’s storage',
  sh: n => n ? `A sponsor doubles gifts: ${n}` : 'Add a sponsor who doubles gifts', sn: 'Sponsor name', sb: 'Total budget, RM', sc: 'At most per person, RM', nums: ['left in the budget', 'gifts doubled', 'above the need, for food and care'], used: (a, b) => `Spent ${a} of ${b}`,
  rulesH: 'When a gift is not doubled', rules: ['The person already had one doubled this month.', 'The sponsor’s budget has run out.', 'The gift alone covers the whole bill.'], rulesP: 'For now one person means one browser. The payment system will do the real check; it does not exist yet.',
  gifts: 'Gifts', noGifts: 'Nothing yet. A gift will show up here by itself.', plus: m => `+ ${m} from the sponsor`, reset: 'Back to the example', resetDone: 'The example is back', blank: 'Clear the example and add your own', blankDone: 'You can add your own animals',
  offP: 'Is the list ready? Only what you wrote on this page goes to the server.', make: 'Get the link for donors', making: 'Creating…', noServer: 'You can get the link for donors when the site is opened from the internet. The server is not answering now.',
  onH: 'The link for donors is ready', onlyMe: 'Created, but only you can see it', try: 'Try it yourself: point your phone’s camera at the square and give. No money is taken.', tryHere: 'Try it yourself: open it as a donor and give. No money is taken.', onP: 'The link is added to your messages by itself.', toDonors: 'Next: the donor table', toList: 'Back to the messages', inTab: 'Your messages are open in the next browser tab. Go back there.', donors: 'Copy the link', edit: 'Animals in the fundraiser', extra: 'Let a colleague in or close the fundraiser', mate: 'Copy the link for a colleague', mateP: 'The colleague link lets people change the fundraiser, so never send it to donors. Keep it: if you clear this browser, it is the only way back in.', local: 'The server is running on this computer, so the link will not open for donors yet.', keep: 'If nobody opens this page and no gifts come for 60 days, the fundraiser is deleted.', close: 'Close the fundraiser', sure: 'Really close it?', closed: 'Closed. A copy stays in this browser', copied: 'Link copied',
  lostNet: 'No connection to the server. These are the last known numbers.', notSaved: 'Not saved: no connection. Please try again.', refused: 'This value does not work', slow: 'Too many actions in a row. Please wait a few minutes.', full: 'The server has no room for new fundraisers', oops: 'That did not work. Please try again.', load: 'Opening the fundraiser…', retry: 'Try again',
  goneH: 'This fundraiser is closed', goneP: 'Someone closed it, it expired, or the link is incomplete.', back: 'To my trial fundraiser',
  twoH: 'This browser already has another shared fundraiser', twoP: 'The browser remembers only one. If you open the new one, the old one stays reachable through its own colleague link. Copy that link now.', twoCopy: 'Copy the link to the old one', twoNew: 'Open the new one', twoOld: 'Keep the old one' } };

const { store, shared, say: textOf } = Campaign, esc = Art.esc, $ = s => document.querySelector(s);
// state: 'local' trial, or shared: 'load', 'on', 'fail', 'gone', 'two'
const S = { lang: (navigator.language || '').startsWith('ru') ? 'ru' : 'en', chosen: false, c: store.load(), key: null, rev: 0, state: 'local', alive: null, offline: false, other: null, open: {} };
const t = () => T[S.lang], word = v => textOf(v, S.lang), num = v => Number(v).toLocaleString(t().loc), rm = v => 'RM\u00a0' + Number(v).toLocaleString(t().loc, { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
const full = path => new URL(path, location.href).href, mate = s => full(`fund.html#f=${s.id}&key=${s.key}`), donors = () => Campaign.link({ fund: S.key?.id, lang: S.chosen ? S.lang : '' });

// ---------- drawing ----------
// If the messages are open in another tab, "next" goes back there: the donor table lives only in that tab.
const beside = () => { try { return !!window.opener && !window.opener.closed; } catch { return false; } }, to = tab => `href="index.html#${tab}"${beside() ? ' target="ptb-list"' : ''}`;
const next = (text, button) => `<div class="next"><p>${text}</p>${button}</div>`, fold = (id, title, inside) => `<details id="${id}" ${S.open[id] ? 'open' : ''}><summary>${title}</summary><div>${inside}</div></details>`;
// Opened with Ctrl or from a menu, this tab cannot bring the messages to the front, so it says where they are.
const onward = x => beside() ? `<a class="go" ${to('letters')}>${x.toList}</a>` : S.beside ? `<b>${x.inTab}</b>` : `<a class="go" ${to('donors')}>${x.toDonors}</a>`;
function readyBlock(x) {
  const url = full(donors());
  return `<div class="ready">${QR.svg(url, x.onH)}<div><h1>${Net.local ? x.onlyMe : x.onH}</h1><p class="url">${esc(url)}</p><div class="acts"><button class="sec" id="copyD">${x.donors}</button><a class="sec" target="_blank" rel="noopener" id="open" href="${esc(donors())}">${x.page}</a></div>${Net.local ? `<p class="bad">${x.local}</p>` : `<p class="onwide">${x.try}</p><p class="onphone">${x.tryHere}</p>`}</div><div class="live"><h2>${x.gifts}</h2><div id="gifts">${gifts(x)}</div></div></div>`;
}
const nums = x => { const c = S.c, sp = c.sponsor; return `<div class="pot"><div style="width:${sp.budget ? sp.used / sp.budget * 100 : 0}%"></div></div><p>${x.used(rm(sp.used), rm(sp.budget))}</p>
<div class="nums"><div><b>${rm(Campaign.r2(sp.budget - sp.used))}</b>${x.nums[0]}</div><div><b>${num(c.doubled)}</b>${x.nums[1]}</div><div><b>${rm(c.spare)}</b>${x.nums[2]}</div></div>`; };
const gifts = x => S.c.gifts.length ? `<ul class="check" style="margin-top:8px">${S.c.gifts.slice(-8).reverse().map(g => `<li><span>${esc(g.name)}</span><b>${rm(g.amount)}${g.match ? ` <small class="tiny">${x.plus(rm(g.match))}</small>` : ''}</b></li>`).join('')}</ul>` : S.state === 'on' ? `<p style="margin-top:8px">${x.noGifts}</p>` : '';
const field = (id, label, v, type = 'text', cls = '') => `<label class="fld ${cls}">${label}<input id="${id}" data-fund data-was="${esc(v)}" type="${type}" ${type === 'number' ? 'min="0" step="any" inputmode="decimal"' : 'maxlength="80"'} value="${esc(v)}"></label>`;
const card = (x, a) => `<div class="an"><div><label class="ph" title="${x.photo}">${Art.mini(a)}<input type="file" accept="image/*" data-photo="${a.id}" id="ph-${a.id}" aria-label="${x.photo}: ${esc(a.name)}"></label></div>${field(`${a.id}-name`, x.an.name, a.name)}<label class="fld">${x.an.kind}<select id="${a.id}-kind" data-fund>${Object.keys(x.kindsA).map(k => `<option value="${k}" ${a.kind === k ? 'selected' : ''}>${x.kindsA[k]}</option>`).join('')}</select></label>${field(`${a.id}-need`, x.an.need, word(a.need), 'text', 'wide')}${field(`${a.id}-goal`, x.an.goal, a.goal, 'number', 'half')}${field(`${a.id}-raised`, x.an.raised, a.raised, 'number')}<div class="ends">${a.photo ? `<button class="link" data-nophoto="${a.id}">${x.noPhoto}</button> ` : ''}<button class="link" data-del="${a.id}" aria-label="${x.del}: ${esc(a.name)}">${x.del}</button></div></div>`;
function screen(x) {
  if (S.state === 'load') return `<div class="empty"><p>${x.load}</p></div>`;
  if (S.state === 'fail') return `<div class="empty"><h1>${x.lostNet.split('.')[0]}</h1><button class="go" id="retry">${x.retry}</button></div>`;
  if (S.state === 'gone') return `<div class="empty"><h1>${x.goneH}</h1><p>${x.goneP}</p><button class="go" id="back">${x.back}</button></div>`;
  if (S.state === 'two') return `<div class="empty"><h1>${x.twoH}</h1><p>${x.twoP}</p><div class="acts"><button class="go" id="twoCopy">${x.twoCopy}</button><button class="sec" id="twoNew">${x.twoNew}</button><button class="sec" id="twoOld">${x.twoOld}</button></div></div>`;
  const c = S.c, sp = c.sponsor, on = S.state === 'on', example = c.animals.some(a => Campaign.drawn(a.photo));
  const sponsor = fold('f-sp', x.sh(esc(word(sp.name))), `<div class="set" style="margin-top:0">${field('sp-name', x.sn, word(sp.name))}${field('sp-budget', x.sb, sp.budget, 'number')}${field('sp-cap', x.sc, sp.cap, 'number')}</div><div id="nums">${nums(x)}</div><h3 style="margin-top:24px">${x.rulesH}</h3><ul class="safe">${x.rules.map(v => `<li>${v}</li>`).join('')}</ul><p class="tiny" style="margin-top:10px">${x.rulesP}</p>`);
  const extra = on ? fold('f-extra', x.extra, `<p>${x.mateP} ${x.keep}</p><div class="acts" style="margin-top:14px"><button class="sec" id="copyM">${x.mate}</button><button class="link" id="close">${x.close}</button></div>`) : '';
  const bar = on ? next(x.onP, onward(x)) : S.alive ? next(x.offP, `<button class="go" id="make">${x.make}</button>`) : S.alive === false ? next(x.noServer, onward(x)) : '';
  return `${on ? readyBlock(x) : `<h1>${x.fh}</h1><p class="lead">${example ? x.flEx : x.fl}</p>`}<p class="bad" id="net" style="margin-top:14px" ${S.offline ? '' : 'hidden'}>${x.lostNet}</p>
${on ? `<h2 style="margin-top:40px">${x.edit}</h2>` : `<div class="acts" style="margin-top:6px;column-gap:24px">${example ? `<button class="link" id="blank">${x.blank}</button>` : `<button class="link" id="reset">${x.reset}</button>`}<a class="link" target="_blank" rel="noopener" id="open" href="${esc(donors())}">${x.look}</a></div>`}
<div style="margin-top:16px">${c.animals.map(a => card(x, a)).join('')}</div><button class="sec" id="add" style="margin-top:8px" ${c.animals.length >= Campaign.MAX_ANIMALS ? 'disabled' : ''}>${x.add}</button>
<div class="set">${field('shelter', x.shelter, word(c.shelter), 'text', 'short')}</div>${sponsor}${extra}${on ? '' : `<div id="gifts" style="margin-top:18px">${gifts(x)}</div>`}${bar}`;
}
function draw(focus) {
  const x = t(); document.documentElement.lang = S.lang; document.title = `${x.here}. ${x.brand}`;
  $('#logo').innerHTML = `<svg viewBox="0 0 300 165" aria-hidden="true">${Art.bowl('', 1)}</svg>${x.brand}`; $('#nav').innerHTML = ['href="fund.html" aria-current="page"', to('donors'), to('letters')].map((v, i) => `<a ${v}><i>${i + 1}</i>${x.steps[i]}</a>`).join('');
  for (const l of ['ru', 'en']) $('#l-' + l).setAttribute('aria-pressed', S.lang === l); $('#app').innerHTML = screen(x); $('#foot').textContent = x.foot + (S.c?.animals.some(a => Campaign.drawn(a.photo)) ? ' ' + x.drawn : ''); if (focus) $(focus)?.focus({ preventScroll: true });
}
const saved = key => { const [id, k] = key.split('-'), a = S.c.animals.find(v => v.id === id); return key === 'shelter' ? word(S.c.shelter) : id === 'sp' ? word(S.c.sponsor[k]) : a && (k === 'need' ? word(a.need) : a[k]); };
const shape = c => JSON.stringify(c.animals.map(a => [a.id, a.photo]));
// New numbers without redrawing: the field in use, and the cursor in it, stay as they are.
function refreshFields() {
  if (!$('#nums')) return draw(); const x = t(), set = (id, v) => { const e = $('#' + id); if (!e || e === document.activeElement) return; if (e.value !== String(v)) e.value = v; e.dataset.was = v; };
  for (const a of S.c.animals) { for (const k of ['name', 'kind', 'goal', 'raised']) set(`${a.id}-${k}`, a[k]); set(`${a.id}-need`, word(a.need)); const p = $(`#ph-${a.id}`)?.previousElementSibling; if (p && !a.photo) p.outerHTML = Art.mini(a); }
  set('shelter', word(S.c.shelter)); set('sp-name', word(S.c.sponsor.name)); set('sp-budget', S.c.sponsor.budget); set('sp-cap', S.c.sponsor.cap); $('#nums').innerHTML = nums(x); $('#gifts').innerHTML = gifts(x); $('#net').hidden = !S.offline;
}
function show(c, redraw) { const same = shape(c) === shape(S.c); S.c = c; if (redraw || !same) { const a = document.activeElement?.id; draw(a && '#' + a); } else refreshFields(); }
let timer; function say(s) { const e = $('#say'); e.textContent = s; e.className = ''; clearTimeout(timer); timer = setTimeout(() => { e.className = 'hide'; }, 2500 + s.length * 30); }

// ---------- changes ----------
const trouble = r => { const x = t(); return r.status === 0 ? x.notSaved : r.status === 429 ? x.slow : r.status === 507 ? x.full : r.error === 'photo' ? x.badPhoto : r.status === 400 ? x.refused : x.oops; };
const accept = r => { S.rev = r.rev; S.offline = false; return Campaign.clean(r.campaign); };
const lost = r => { if (r.status !== 404 && r.status !== 403) return false; S.state = 'gone'; draw(); return true; };
let queue = Promise.resolve(); // changes go out in the order they were made
function change(op, redraw) {
  if (S.state === 'local') { const c = Campaign.edit(store.load(), op), ok = !!c && store.save(c); if (c && !ok) say(t().photoBig); show(c || S.c, redraw); return Promise.resolve(!!c); }
  return queue = queue.then(async () => { const s = S.key; if (!s) return false; const r = await Net.edit(s, op); if (s !== S.key || lost(r)) return false; if (r.status === 200) { show(accept(r), redraw); return true; } say(trouble(r)); show(S.c, redraw); return false; }).catch(() => false);
}
async function poll() {
  const s = S.key, before = queue; if (S.state !== 'on' && S.state !== 'load') return; const first = S.state === 'load', r = await Net.view(s.id, S.rev, s.key);
  if (s !== S.key || before !== queue || lost(r)) return; // a change made meanwhile brings newer numbers itself
  if (r.status === 200) { const c = accept(r); if (first) { S.state = 'on'; shared.set(s); S.c = c; draw(); } else show(c); }
  else if (r.status !== 204) { if (first) { S.state = 'fail'; draw(); } else { S.offline = true; $('#net') && ($('#net').hidden = false); } }
  else if (S.offline) { S.offline = false; $('#net') && ($('#net').hidden = true); }
}
function join(s) { S.key = s; S.rev = 0; S.state = 'load'; draw(); poll(); }
function goLocal() { S.key = null; S.rev = 0; S.offline = false; S.state = 'local'; S.c = store.load(); draw(); if (S.alive === null) Net.alive().then(v => { S.alive = v; if (S.state === 'local') draw(document.activeElement?.id && '#' + document.activeElement.id); }); }
async function make() {
  const b = $('#make'); b.disabled = true; b.textContent = t().making; const r = await Net.create(S.c);
  if (r.status !== 201) { say(trouble(r)); return draw('#make'); } S.key = { id: r.id, key: r.key }; if (!shared.set(S.key)) say(t().mateP); S.state = 'on'; S.c = accept(r); draw(); scrollTo(0, 0); $('#copyD').focus({ preventScroll: true });
}
async function close() {
  const s = S.key, r = await Net.close(s); if (r.status !== 200 && r.status !== 404) return say(trouble(r));
  store.save(Campaign.clean({ ...S.c, animals: S.c.animals.map(a => ({ ...a, photo: a.photo.startsWith('p/') ? '' : a.photo })) })); shared.forget(); S.alive = true; goLocal(); say(t().closed);
}
// Photos are made small here, so they load fast and carry no location data from the camera.
async function photo(id, file) {
  let url; try {
    const b = await createImageBitmap(file), k = Math.max(600 / b.width, 520 / b.height), v = document.createElement('canvas'); v.width = 600; v.height = 520;
    v.getContext('2d').drawImage(b, (600 - b.width * k) / 2, (520 - b.height * k) / 2, b.width * k, b.height * k); url = v.toDataURL('image/jpeg', .8);
  } catch { return say(t().badPhoto); }
  change({ do: 'animal', id, field: 'photo', value: url }, true);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  say(t().copied);
}
let sure;
document.addEventListener('toggle', e => { if (e.target.id) S.open[e.target.id] = e.target.open; }, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const x = t();
  if (b.id === 'l-ru' || b.id === 'l-en') { S.lang = b.id.slice(2); S.chosen = true; draw(); }
  else if (b.id === 'make') make();
  else if (b.id === 'copyD') copy(full(donors())); else if (b.id === 'copyM') copy(mate(S.key));
  else if (b.id === 'close') { if (b.textContent === x.sure) { clearTimeout(sure); close(); } else { b.textContent = x.sure; sure = setTimeout(() => { b.textContent = x.close; }, 5000); } }
  else if (b.id === 'retry') join(S.key); else if (b.id === 'back') { const m = shared.get(); if (m && m.id === S.key?.id && m.key === S.key.key) shared.forget(); if (shared.get() && Net.web) join(shared.get()); else goLocal(); } // a bad link must not cost the shelter its good key
  else if (b.id === 'twoCopy') copy(mate(shared.get())); else if (b.id === 'twoNew') join(S.other); else if (b.id === 'twoOld') join(shared.get());
  else if (b.id === 'reset') { store.reset(); show(store.load(), true); say(x.resetDone); }
  else if (b.id === 'blank') { store.reset(); store.save(Campaign.clean(Campaign.blank())); show(store.load(), true); say(x.blankDone); }
  else if (b.id === 'add') { if (await change({ do: 'add', value: x.fresh }, true)) $(`#${S.c.animals.at(-1)?.id}-name`)?.select(); }
  else if (b.dataset.del) change({ do: 'del', id: b.dataset.del }, true);
  else if (b.dataset.nophoto) change({ do: 'animal', id: b.dataset.nophoto, field: 'photo', value: '' }, true);
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset; if (d.photo) { if (el.files[0]) photo(d.photo, el.files[0]); return; } if (d.fund === undefined) return;
  const value = el.value.trim(), [id, name] = el.id.split('-');
  if (el.type === 'number' && (value === '' || !Number.isFinite(+value))) { el.value = d.was; return; } // unreadable: the old number comes back
  const was = Number(d.was); d.was = value; // the next edit of this field counts from what is on the screen now
  change(id === 'shelter' ? { do: 'shelter', value } : id === 'sp' ? { do: 'sponsor', field: name, value } : { do: 'animal', id, field: name, value, ...(name === 'raised' ? { was } : {}) }).then(ok => {
    // Enter leaves the cursor in the field, so show there what was really saved, unless the person is already typing again.
    const v = saved(el.id), typing = el.value.trim() !== value; if (v === undefined) return; if (!typing) el.value = v; if (!typing || !ok) d.was = v;
  });
});
document.addEventListener('focusout', e => { if (e.target.dataset?.fund !== undefined) setTimeout(() => { if ($('#nums')) refreshFields(); }); });
addEventListener('storage', e => { if (e.key === store.KEY && S.state === 'local') show(store.load()); });
setInterval(() => { if (document.visibilityState === 'visible') poll(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.state === 'on') poll(); });
function open() {
  const p = new URLSearchParams(location.hash.slice(1)), link = { id: p.get('f'), key: p.get('key') }, mine = shared.get(); S.beside ||= p.has('beside');
  if (location.hash) history.replaceState(null, '', location.pathname); // the key does not stay in the address bar
  if (shared.ok(link) && mine && mine.id !== link.id) { S.other = link; S.state = 'two'; draw(); } else if (shared.ok(link)) join(link); else if (p.has('f')) { S.state = 'gone'; draw(); } else if (mine && Net.web) join(mine); else goLocal();
}
addEventListener('hashchange', () => { if (location.hash) open(); });
window.name = 'ptb-fund';
open();
}
