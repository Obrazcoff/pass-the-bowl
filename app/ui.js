// The start page and steps 2 and 3: the donor table, the messages. Step 1, the animals, is a separate page (fund.html), because it may talk to the server.
// The donor table lives in memory and is gone when the tab closes. The browser does not let this page send anything anywhere.
{
'use strict';
const T = {
ru: {
  brand: 'Передай миску', loc: 'ru',
  steps: ['Животные', 'Доноры', 'Письма'],
  start: { h1: 'Кому написать, чтобы приюту помогли снова', lead: 'У приюта есть список людей, которые уже дарили деньги. Мы подскажем, кому написать сначала, и подготовим каждому письмо со ссылкой на ваших животных.', demo: 'Показать на примере', demoP: 'Займёт минуту, загружать ничего не нужно.', own: 'Начать со своими данными', h2: 'Всего три шага', steps: ['Впишите, кому нужна помощь, и получите ссылку для доноров.', 'Загрузите таблицу прошлых подарков. Она останется на вашем компьютере.', 'Скопируйте готовое письмо и отправьте своей почтой. Подарки появятся на шаге 1.'], donor: 'Открыть страницу, которую увидит донор' },
  foot: 'Ранняя версия. Страница ничего не отправляет. Таблица доноров исчезнет, когда вы закроете вкладку. Картинку нарисовал ИИ.',
  h1: 'Загрузите таблицу прошлых подарков', lead: 'Кто, когда и сколько подарил, в формате CSV. Таблица не уходит с этого компьютера. Проверьте сами: отключите интернет, и всё продолжит работать.',
  choose: 'Выбрать файл', other: 'Другой файл', sample: 'Взять пример', read: (d, g) => `Таблица прочитана: доноров ${d}, подарков ${g}.`, more: 'Что ещё нашли в таблице', drop: 'Или перетащите файл сюда', sampleName: 'Пример с придуманными донорами',
  whyh: 'Как должна выглядеть таблица', why: 'Одна строка это один подарок. Названия столбцов могут быть на английском, малайском или русском. Почта, животное и отказ от писем необязательны, но полезны.',
  eg: [['Имя', 'Дата', 'Сумма', 'Животное'], ['Аиша', '14/03/2026', '50', 'Luna'], ['Кумар', '02/04/2026', '40', 'Toby'], ['Аиша', '20/05/2026', '30', '']],
  found: ['Подарков с именем животного', 'Просили не писать'],
  bad: { noName: 'Строк без имени и контакта', badDate: 'Строк без понятной даты', badAmount: 'Строк без суммы', refund: 'Возвратов', future: 'Строк с датой в будущем', duplicate: 'Повторов' }, skipped: 'пропустили',
  lines: 'Первые такие строки в файле:', cols: 'Проверить столбцы', col: { name: 'Имя', date: 'Дата', amount: 'Сумма', contact: 'Почта или телефон', animal: 'Животное', stop: 'Не писать' }, none: 'нет в таблице',
  order: 'Порядок в датах', orders: { dmy: 'день, месяц, год', mdy: 'месяц, день, год' }, unsure: 'По датам не понять, что стоит первым, день или месяц. Мы взяли день. Если это не так, исправьте ниже.',
  need: 'Не нашли столбцы с именем, датой и суммой. Укажите их ниже.', nogifts: 'В таблице нет ни одного подарка, который удалось прочитать. Проверьте столбцы.',
  err: { xlsx: 'Это файл Excel. Откройте его и сохраните как CSV: Файл, Сохранить как, CSV.', empty: 'В файле нет строк с подарками.', other: 'Файл не удалось прочитать.' },
  next: 'Показать письма', nextP: 'Осталось посмотреть, кому написать.',
  h2: 'Напишите этим людям', how: ['Скопируйте письмо.', 'Отправьте его своей почтой или в WhatsApp.', 'Нажмите «Отправил», откроется следующее.'],
  demoNote: 'Это пример, все доноры придуманы.', demoOwn: 'Начать со своими данными', noLink: 'В письмах пока нет ссылки, по которой можно помочь.', getLink: 'Получить ссылку на шаге 1', setH: n => `Настройки и поиск. Писем: ${n}`,
  noData: 'Сначала загрузите таблицу прошлых подарков или возьмите пример.', toTable: 'Загрузить таблицу',
  limit: 'Сколько писем успеете', rest: 'Не писать после подарка, месяцев', find: 'Найти человека', link: 'Ссылка на страницу сбора', auto: 'вставится сама',
  newsH: n => n ? `Хорошие новости: ${n}` : 'Отметьте хорошие новости', newsP: 'Письмо расскажет человеку о животном, которому он помог. Отмечайте только то, что точно знаете.', kinds: { '': 'пока нет', home: 'уже дома', well: 'в порядке' }, noAnimals: 'В таблице нет столбца с животными, поэтому письма будут общими.',
  left: (a, b) => `Осталось написать: ${a} из ${b}`, rested: n => `Ещё ${n} недавно помогли, их не трогаем.`, nobody: 'Никого не нашли.', allRest: 'Сейчас писать некому: все недавно помогли или просили не писать.', save: 'Скачать список',
  fact: (n, a, m) => `Подарков: ${n}. Последний ${a}, ${m ? `${m} мес. назад` : 'в этом месяце'}`, ask: 'попросить', cols3: ['Человек', 'Попросить', 'О чём письмо'], sent: 'отправлено', tag: { home: a => `${a}: дома`, well: a => `${a}: в порядке`, gen: 'общее письмо' },
  to: 'Письмо для:', copy: 'Скопировать письмо', copied: 'Письмо скопировано. Вставьте его в почту.', mark: 'Отправил, следующее', markSoon: 'Уже отправил', copyMore: 'Скопировать ещё раз', unmark: 'Вернуть в список', whyH: 'Почему этот человек в списке',
  hi: n => `${n}, здравствуйте!`, home: a => `Хорошая новость: ${a} уже дома. Вы помогли, когда это было нужно. Теперь помощь нужна другим.`, well: a => `Хорошая новость: ${a} снова в порядке, лечение закончено. Вы помогли, когда это было нужно. Теперь помощь нужна другим.`,
  genHome: a => `Благодаря таким людям, как вы, ${a} уже дома. Теперь помощь нужна другим.`, genWell: a => `Благодаря таким людям, как вы, ${a} снова в порядке. Теперь помощь нужна другим.`, plain: 'Вы уже помогали нашим животным, и мы это помним. Сейчас помощь снова нужна.',
  who: 'Кому передать миску дальше?', sum: a => `Очень поможет ${a}, как в прошлый раз.`, linkLine: l => `Выбрать можно здесь: ${l}`, reply: 'Если хотите помочь, просто ответьте на это письмо.', stopLine: 'Если не хотите получать такие письма, напишите нам, и мы больше не потревожим.',
  why2: (l, amt, big) => `Почему в списке: ${l >= 1.15 ? `шанс подарка в ${num(l, 1)} раза выше среднего по вашей таблице` : l > .9 ? 'шанс подарка обычный для вашей таблицы' : 'шанс подарка ниже среднего'}${amt >= 1.3 ? (l > .9 ? ', и подарки крупнее, чем у большинства' : ', зато подарки крупнее, чем у большинства') : big ? `${l > .9 ? ', и' : ', зато'} однажды человек дал ${big}` : ''}.`,
  askWhy: 'Просим столько же, сколько в прошлый раз.', srcP: 'Человек помогал именно этому животному, так записано в таблице.', srcG: 'В таблице нет новости о животном, которому помог этот человек, поэтому письмо этого не утверждает.',
  page: 'Что увидит человек по ссылке',
  file: ['Имя', 'Контакт', 'Сколько попросить', 'Последний подарок', 'Отправлено', 'Письмо'], fname: 'komu-napisat', yes: 'да',
  ph: 'Симуляция: сколько принесут 200 писем', pp: 'По датам и суммам прошлых подарков мы оцениваем для каждого шанс подарка и сумму и поднимаем тех, кто хоть раз дал много. Проверили на настоящих прошлых донорах двух американских организаций: на каждой 4000 раз разыграли рассылку маленького приюта, 1000 человек в таблице, 200 писем. Подарки настоящие, рассылки смоделированы.',
  bars: ['Наш список', 'Самый крупный подарок', 'Кто давал недавно', 'Случайные люди'], orgs: ['Первая организация, 96 367 доноров', 'Вторая организация, 49 045 доноров'], pl: 'Привычку писать тем, кто давал недавно, список уверенно обгоняет на обеих. С простым правилом «сначала те, у кого самый крупный подарок» выходит ничья: на первой список чуть впереди, на второй чуть позади. Все эти доноры жили не в Малайзии, поэтому у вас результат может быть другим.' },
en: {
  brand: 'Pass the Bowl', loc: 'en',
  steps: ['Animals', 'Donors', 'Messages'],
  start: { h1: 'Who to write to, so your shelter gets help again', lead: 'Your shelter has a list of people who gave before. We show who to write to first and prepare a message for each of them, with a link to your animals.', demo: 'See an example', demoP: 'It takes a minute and there is nothing to upload.', own: 'Start with your own data', h2: 'Just three steps', steps: ['Say who needs help and get a link for donors.', 'Add the table of past gifts. It stays on your computer.', 'Copy a ready message and send it from your own mail. Gifts show up in step 1.'], donor: 'Open the page a donor will see' },
  foot: 'Early version. This page sends nothing. The donor table is gone when you close the tab. The picture was drawn by AI.',
  h1: 'Add the table of past gifts', lead: 'Who gave, when and how much, as a CSV file. It never leaves this computer. See for yourself: switch off the internet and everything still works.',
  choose: 'Choose a file', other: 'Another file', sample: 'Use the example', read: (d, g) => `The table is ready: ${d} donors, ${g} gifts.`, more: 'What else we found in the table', drop: 'Or drop a file here', sampleName: 'Example with invented donors',
  whyh: 'What the table looks like', why: 'One row is one gift. Column names can be in English, Malay or Russian. Email, animal and “do not contact” are optional but useful.',
  eg: [['Name', 'Date', 'Amount', 'Animal'], ['Aisha', '14/03/2026', '50', 'Luna'], ['Kumar', '02/04/2026', '40', 'Toby'], ['Aisha', '20/05/2026', '30', '']],
  found: ['Gifts with an animal’s name', 'Asked not to be contacted'],
  bad: { noName: 'Rows with no name or contact', badDate: 'Rows without a readable date', badAmount: 'Rows without an amount', refund: 'Refunds', future: 'Rows dated in the future', duplicate: 'Repeated rows' }, skipped: 'skipped',
  lines: 'First such rows in the file:', cols: 'Check the columns', col: { name: 'Name', date: 'Date', amount: 'Amount', contact: 'Email or phone', animal: 'Animal', stop: 'Do not contact' }, none: 'not in the table',
  order: 'Order in dates', orders: { dmy: 'day, month, year', mdy: 'month, day, year' }, unsure: 'The dates do not show whether the day or the month comes first. We assumed the day. If that is wrong, change it below.',
  need: 'We could not find the name, date and amount columns. Please pick them below.', nogifts: 'No readable gifts in this table. Please check the columns.',
  err: { xlsx: 'This is an Excel file. Open it and save it as CSV: File, Save As, CSV.', empty: 'There are no gifts in this file.', other: 'The file could not be read.' },
  next: 'Show the messages', nextP: 'Now see who to write to.',
  h2: 'Write to these people', how: ['Copy the message.', 'Send it from your own mail or WhatsApp.', 'Press “Sent” and the next one opens.'],
  demoNote: 'This is an example, all donors are invented.', demoOwn: 'Start with your own data', noLink: 'The messages have no link for giving yet.', getLink: 'Get the link in step 1', setH: n => `Settings and search. Messages: ${n}`,
  noData: 'Add the table of past gifts first, or use the example.', toTable: 'Add the table',
  limit: 'Messages you have time for', rest: 'Months of rest after a gift', find: 'Find a person', link: 'Link to your donation page', auto: 'added for you',
  newsH: n => n ? `Good news: ${n}` : 'Mark the good news', newsP: 'The message tells people about the animal they helped. Mark only what you know for sure.', kinds: { '': 'no news', home: 'home now', well: 'well again' }, noAnimals: 'The table has no animal column, so messages will be general.',
  left: (a, b) => `Still to write: ${a} of ${b}`, rested: n => `${n} more gave recently, so we leave them in peace.`, nobody: 'Nobody found.', allRest: 'Nobody to write to now: everyone gave recently or asked not to be contacted.', save: 'Download the list',
  fact: (n, a, m) => `${n} gift${n > 1 ? 's' : ''}. Last one ${a}, ${m ? `${m} month${m > 1 ? 's' : ''} ago` : 'this month'}`, ask: 'ask for', cols3: ['Person', 'Ask for', 'Message about'], sent: 'sent', tag: { home: a => `${a} is home`, well: a => `${a} is well`, gen: 'general message' },
  to: 'Message for:', copy: 'Copy the message', copied: 'Message copied. Paste it into your mail.', mark: 'Sent, next one', markSoon: 'Already sent', copyMore: 'Copy again', unmark: 'Put back', whyH: 'Why this person is on the list',
  hi: n => `Hi ${n},`, home: a => `Good news: ${a} is home now. You helped when it mattered. Now others need help.`, well: a => `Good news: ${a} is well again and the treatment is over. You helped when it mattered. Now others need help.`,
  genHome: a => `Thanks to people like you, ${a} is home now. Now others need help.`, genWell: a => `Thanks to people like you, ${a} is well again. Now others need help.`, plain: 'You have helped our animals before, and we remember it. They need help again now.',
  who: 'Who should get the bowl next?', sum: a => `${a}, the same as last time, would help a lot.`, linkLine: l => `You can choose here: ${l}`, reply: 'If you would like to help, just reply to this message.', stopLine: 'If you would rather not get these messages, tell us and we will stop.',
  why2: (l, amt, big) => `Why on the list: ${l >= 1.15 ? `the chance of a gift is ${num(l, 1)} times the average in your table` : l > .9 ? 'the chance of a gift is about average for your table' : 'the chance of a gift is below average'}${amt >= 1.3 ? (l > .9 ? ', and the gifts are larger than most' : ', but the gifts are larger than most') : big ? `${l > .9 ? ', and' : ', but'} this person once gave ${big}` : ''}.`,
  askWhy: 'We ask for the same as last time.', srcP: 'This person helped this very animal, the table says so.', srcG: 'The table has no news about an animal this person helped, so the message does not claim it.',
  page: 'What the person will see',
  file: ['Name', 'Contact', 'Ask for', 'Last gift', 'Sent', 'Message'], fname: 'who-to-write-to', yes: 'yes',
  ph: 'Simulation: what 200 messages bring in', pp: 'From past gift dates and amounts we estimate each person’s chance of giving and the likely amount, and move up people who once gave a lot. We tested this on real past donors of two US organisations: on each we replayed a small shelter’s mailing 4,000 times, with 1,000 people in the table and 200 messages. The gifts are real, the mailings are simulated.',
  bars: ['Our list', 'Largest gift first', 'Most recent first', 'Random people'], orgs: ['First organisation, 96,367 donors', 'Second organisation, 49,045 donors'], pl: 'The list is clearly ahead of the habit of writing to the most recent donors on both. Against the simple rule “largest gift first” it is a tie: slightly ahead on the first, slightly behind on the second. None of these donors lived in Malaysia, so your result may differ.' } };

const PROOF = [[236.8, 226.4, 185.7, 156.8], [549.8, 557.6, 285.6, 177.2]]; // src/train_list.py, "small shelter"
const S = { lang: (navigator.language || '').startsWith('ru') ? 'ru' : 'en', tab: 'start', table: null, copied: null, open: {}, col: null, order: '', name: '', error: '', data: null, scale: 1, news: {}, limit: 200, rest: 3, link: '', q: '', who: null, sent: new Set(), saved: true, chosen: false };
const $ = s => document.querySelector(s), t = () => T[S.lang], esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v, d = 0) => Number(v).toLocaleString(t().loc, { maximumFractionDigits: d }), rm = v => 'RM ' + Number(v).toLocaleString(t().loc, { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
const today = Core.day(), narrow = matchMedia('(max-width:820px)');

// ---------- data ----------
function take(text, name, sample) {
  S.error = ''; S.name = name; S.sent = new Set(); S.saved = true; S.news = {}; S.who = undefined; S.copied = null; S.q = ''; S.order = '';
  S.table = Core.readTable(text); if (!S.table.rows.length) { S.table = S.data = null; S.error = 'empty'; return; }
  S.col = Core.guess(S.table.header); count(); if (sample) S.news = { luna: 'home', toby: 'home', mimi: 'well' };
}
const ready = () => S.col && S.col.date >= 0 && S.col.amount >= 0 && (S.col.name >= 0 || S.col.contact >= 0);
function count() {
  S.data = null; if (!ready()) return;
  S.data = Core.buildDonors(S.table.rows, S.col, today, S.order || undefined); S.scale = Core.scoreAll(S.data.donors, today);
  S.usual = Core.median(S.data.donors.map(d => d.amount)) || 1;
}
const week = () => Core.weekList(S.data.donors, today, { limit: S.limit, rest: S.rest });
const news = d => Core.newsFor(d, S.news);
const petName = id => animals().find(a => a.id === id)?.name || id;
function animals() {
  const m = new Map(); for (const d of S.data.donors) for (const g of d.gifts) if (g.animal) { const id = Core.norm(g.animal); m.has(id) ? m.get(id).n++ : m.set(id, { id, name: g.animal, n: 1 }); }
  return [...m.values()].sort((a, b) => b.n - a.n);
}
// Where the letter sends this person: the shelter's own link, or the shared fundraiser with this person's news and usual amount.
const page = d => { const n = news(d); return Campaign.link({ fund: Campaign.shared.get()?.id, ...(n?.personal ? { animal: n.animal, kind: n.kind } : {}), amount: d.f.last, lang: S.chosen ? S.lang : '', example: S.name === '*' }); };
const link = d => S.link || ((Campaign.shared.get() || S.name === '*') && /^http/.test(location.protocol) ? new URL(page(d), location.href).href : '');
function letter(d) {
  const x = t(), n = news(d), first = d.name.includes('@') ? '' : d.name;
  const body = !n ? x.plain : n.personal ? x[n.kind](n.animal) : x[n.kind === 'home' ? 'genHome' : 'genWell'](petName(n.id));
  return [first ? x.hi(first) : '', `${body}${n ? ' ' + x.who : ''}`, `${x.sum(rm(d.f.last))} ${link(d) ? x.linkLine(link(d)) : x.reply}`, x.stopLine].filter(Boolean).join('\n\n');
}

// ---------- start ----------
// One red button on every screen; when there is a next step, it waits at the bottom edge and is always in sight.
const next = (text, button) => `<div class="next"><p>${text}</p>${button}</div>`;
const animalsLink = () => S.table ? 'href="fund.html#beside=1" target="ptb-fund"' : 'href="fund.html"'; // with a table loaded, step 1 opens beside it: the table lives only in this tab
function startScreen() {
  const x = t().start;
  return `<div class="two mid"><div><h1>${x.h1}</h1><p class="lead">${x.lead}</p><div class="acts" style="margin-top:26px"><button class="go big" id="demo">${x.demo}</button><a class="sec big" ${animalsLink()}>${x.own}</a></div><p class="tiny" style="margin-top:12px">${x.demoP}</p></div><img class="art" src="${Art.src('img/shelter-desk.webp')}" width="900" height="600" alt=""></div>
<section class="proof"><h2>${x.h2}</h2><ol class="steps">${x.steps.map((p, i) => `<li><b>${i + 1}</b><div><h3>${t().steps[i]}</h3><p>${p}</p></div></li>`).join('')}</ol><a class="link" href="give.html" target="_blank" rel="noopener">${x.donor}</a></section>`;
}

// ---------- step 2: the donor table ----------
const fold = (id, title, inside, open) => `<details id="${id}" ${S.open[id] ?? open ? 'open' : ''}><summary>${title}</summary><div>${inside}</div></details>`;
function tableScreen() {
  const x = t(), r = S.data?.report, opt = (k, v) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>`, zero = r && !r.gifts, fine = r && !zero;
  let out = '';
  if (S.error) out = `<p class="bad" style="margin-top:18px">${x.err[S.error]}</p>`;
  if (S.table) {
    const miss = !ready();
    if (miss || zero) out += `<p class="bad" style="margin-top:18px">${miss ? x.need : x.nogifts}</p>`;
    if (fine) out += `<p class="fine">${x.read(num(r.donors), num(r.gifts))}</p>`;
    if (r?.order === 'unsure' && !S.order) out += `<p class="bad" style="margin-top:14px">${x.unsure}</p>`;
    if (fine) out += fold('f-more', x.more, `<ul class="check" style="margin:0">${[r.withAnimal, r.stopped].map((n, i) => `<li><span>${x.found[i]}</span><b>${num(n)}</b></li>`).join('')}${Object.keys(x.bad).filter(k => r[k]).map(k => `<li><span>${x.bad[k]}, ${x.skipped}</span><b>${num(r[k])}</b></li>`).join('')}</ul>${r.examples.length ? `<p class="tiny">${x.lines} ${r.examples.map(e => e.line).join(', ')}</p>` : ''}`);
    out += fold('f-cols', x.cols, `<div class="grid">${Object.keys(x.col).map(k => `<label class="fld">${x.col[k]}<select id="col-${k}" data-col="${k}">${opt(-1, S.col[k])}${x.none}</option>${S.table.header.map((h, i) => `${opt(i, S.col[k])}${esc(h || i + 1)}</option>`).join('')}</select></label>`).join('')}<label class="fld">${x.order}<select id="order">${['dmy', 'mdy'].map(k => `${opt(k, S.order || (r?.order === 'mdy' ? 'mdy' : 'dmy'))}${x.orders[k]}</option>`).join('')}</select></label></div>`, miss || zero || r?.order === 'unsure');
  }
  return `<div class="two"><div><h1>${x.h1}</h1><p class="lead">${x.lead}</p>
<div class="drop ${fine ? 'small' : ''}" id="drop"><h3>${esc(S.name === '*' ? x.sampleName : S.name || x.drop)}</h3><div class="acts"><input type="file" id="file" accept=".csv,.txt,.tsv,text/csv"><label for="file" class="${fine ? 'quiet' : ''}">${fine ? x.other : x.choose}</label>${fine && S.name === '*' ? '' : `<button class="sec" id="sample">${x.sample}</button>`}</div></div>${out}</div>
<div class="slab"><h2>${x.whyh}</h2><p>${x.why}</p><table class="eg"><thead><tr>${x.eg[0].map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${x.eg.slice(1).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>${fine ? next(x.nextP, `<a class="go" href="#letters">${x.next}</a>`) : ''}`;
}

// ---------- step 3: the messages ----------
function note() {
  const x = t(); if (S.name === '*') return `<p class="note"><span>${x.demoNote}</span><a class="link" ${animalsLink()}>${x.demoOwn}</a></p>`;
  return S.link || Campaign.shared.get() ? '' : `<p class="note"><span>${x.noLink}</span><a class="link" ${animalsLink()}>${x.getLink}</a></p>`;
}
function weekScreen() {
  const x = t(); if (!S.data?.report.gifts) return `<div class="empty"><h1>${x.h2}</h1><p>${x.noData}</p><div class="acts"><a class="go" href="#donors">${x.toTable}</a><button class="sec" id="demo">${x.sample}</button></div></div>`;
  const an = animals(), marked = an.filter(a => S.news[a.id]);
  return `<h1>${x.h2}</h1><ol class="how">${x.how.map(v => `<li>${v}</li>`).join('')}</ol><div id="note">${note()}</div>
<div class="two" style="margin-top:20px"><div><div class="folds">${fold('news', x.newsH(marked.map(a => esc(a.name)).join(', ')), an.length ? `<p class="tiny" style="margin-bottom:12px">${x.newsP}</p><div class="grid news">${an.slice(0, 60).map(a => `<label class="fld">${esc(a.name)}<select data-news="${esc(a.id)}">${Object.keys(x.kinds).map(k => `<option value="${k}" ${(S.news[a.id] || '') === k ? 'selected' : ''}>${x.kinds[k]}</option>`).join('')}</select></label>`).join('')}</div>` : `<p>${x.noAnimals}</p>`)}
${fold('f-set', x.setH(num(S.limit)), `<div class="set" style="margin-top:0"><label class="fld">${x.limit}<input type="number" id="limit" min="1" max="5000" inputmode="numeric" value="${S.limit}"></label><label class="fld">${x.rest}<input type="number" id="rest" min="0" max="24" inputmode="numeric" value="${S.rest}"></label><label class="fld">${x.link}<input type="url" id="link" placeholder="${Campaign.shared.get() ? x.auto : 'https://'}" value="${esc(S.link)}"></label><label class="fld">${x.find}<input type="search" id="q" value="${esc(S.q)}" autocomplete="off"></label></div><button class="link" id="save" style="margin-top:10px">${x.save}</button>`)}</div><div class="bar2"><b id="left"></b></div><div class="cols" aria-hidden="true">${x.cols3.map(v => `<span>${v}</span>`).join('')}</div><div id="rows"></div><p class="tiny" id="rested" style="margin-top:12px"></p></div><div id="side"></div></div>
<section class="proof"><h2>${x.ph}</h2><p class="lead">${x.pp}</p><div class="orgs">${PROOF.map((o, k) => `<div><h3>${x.orgs[k]}</h3>${o.map((v, i) => `<div class="bar"><span>${x.bars[i]}</span><div class="${i ? '' : 'm'}" style="width:${v / Math.max(...o) * 100}%">$${Math.round(v)}</div></div>`).join('')}</div>`).join('')}</div><p class="tiny" style="margin-top:12px">${x.pl}</p></section>`;
}
function panel(d) {
  const x = t(), n = news(d), done = S.sent.has(d.key), copied = S.copied === d.key;
  const buttons = done ? `<button class="sec" id="mark">${x.unmark}</button><button class="link" id="copy">${x.copyMore}</button>` : copied ? `<button class="go" id="mark">${x.mark}</button><button class="link" id="copy">${x.copyMore}</button>` : `<button class="go" id="copy">${x.copy}</button><button class="link" id="mark">${x.markSoon}</button>`;
  return `<div class="msg" id="msg"><h3 class="who">${x.to} ${esc(d.name)}</h3>${d.contact && d.contact !== d.name ? `<p class="tiny who">${esc(d.contact)}</p>` : ''}<div class="bub" id="bub">${esc(letter(d))}</div><div class="acts">${buttons}</div><a class="link" id="page" target="_blank" rel="noopener" href="${esc(page(d))}">${x.page}</a>${fold('f-why', x.whyH, `<p>${x.why2(d.lift, d.amount / S.usual, d.f.max >= 2 * S.scale && d.f.max > d.f.last ? rm(d.f.max) : '').replace(/^[^:]+: (.)/, (_, c) => c.toUpperCase())} ${x.askWhy}</p><p class="tiny">${n?.personal ? x.srcP : x.srcG}</p>`)}</div>`;
}

let shown = [];
function drawRows() {
  if (!$('#rows')) return; const x = t(), w = week(), q = Core.norm(S.q); shown = w.list;
  const list = q ? shown.filter(d => Core.norm(d.name + ' ' + d.contact).includes(q)) : shown;
  if (!list.some(d => d.key === S.who)) S.who = narrow.matches && S.who !== undefined ? null : list[0]?.key ?? null; // the first message is open from the start
  $('#left').textContent = x.left(num(shown.filter(d => !S.sent.has(d.key)).length), num(shown.length)); $('#rested').textContent = w.resting ? x.rested(num(w.resting)) : ''; $('#save').disabled = !shown.length;
  $('#rows').innerHTML = list.map((d, i) => { const n = news(d), done = S.sent.has(d.key), on = d.key === S.who;
    return `<button class="row ${done ? 'done' : ''}" data-who="${i}" aria-pressed="${on}"><span><b>${esc(d.name)}</b><small>${x.fact(d.gifts.length, rm(d.f.last), d.f.recency)}</small></span><b><span class="pre">${x.ask} </span>${rm(d.f.last)}</b><i${n?.personal ? ' class="own"' : ''}>${done ? x.sent : n?.personal ? esc(x.tag[n.kind](n.animal)) : x.tag.gen}</i></button>${on && narrow.matches ? panel(d) : ''}`; }).join('') || `<p>${shown.length ? x.nobody : x.allRest}</p>`;
  const cur = list.find(d => d.key === S.who); $('#side').innerHTML = cur && !narrow.matches ? panel(cur) : ''; drawRows.list = list;
}

// ---------- page ----------
function draw() {
  const x = t(); document.documentElement.lang = S.lang; document.title = x.brand;
  $('#logo').innerHTML = `<svg viewBox="0 0 300 165" aria-hidden="true">${Art.bowl('', 1)}</svg>${x.brand}`; $('#nav').innerHTML = S.tab === 'start' ? '' : [animalsLink(), 'href="#donors"', 'href="#letters"'].map((to, i) => `<a ${to} ${i === { donors: 1, letters: 2 }[S.tab] ? 'aria-current="page"' : ''}><i>${i + 1}</i>${x.steps[i]}</a>`).join('');
  $('#app').innerHTML = { start: startScreen, donors: tableScreen, letters: weekScreen }[S.tab](); $('#foot').textContent = x.foot; for (const l of ['ru', 'en']) $('#l-' + l).setAttribute('aria-pressed', S.lang === l); drawRows();
}
let timer; function say(s) { const e = $('#say'); e.textContent = s; e.className = ''; clearTimeout(timer); timer = setTimeout(() => { e.className = 'hide'; }, 2500); }
async function open(file) {
  try { const text = Core.decode(await file.arrayBuffer()); if (!text.trim()) throw new Error('empty'); take(text, file.name); }
  catch (e) { S.table = S.data = null; S.name = file.name; S.error = T.en.err[e.message] ? e.message : 'other'; }
  draw();
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  say(t().copied);
}
function save() {
  const x = t(), two = n => String(n).padStart(2, '0'), iso = d => `${d.y}-${two(d.m)}-${two(d.d)}`;
  const text = Core.toCSV([x.file, ...shown.map(d => [d.name, d.contact, d.f.last, iso(d.gifts[d.gifts.length - 1].date), S.sent.has(d.key) ? x.yes : '', letter(d)])]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `${x.fname}-${iso(today)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); S.saved = true;
}
// The address says which step is open, so the browser's Back button works. The table itself stays in memory.
const where = () => { const h = location.hash.slice(1); return h === 'donors' || h === 'letters' ? h : h === 'list' ? (S.data ? 'letters' : 'donors') : 'start'; };
function go(tab) { if (where() === tab) { S.tab = tab; draw(); } else location.hash = tab; }
addEventListener('hashchange', () => { S.tab = where(); draw(); scrollTo(0, 0); });
document.addEventListener('toggle', e => { if (e.target.id) S.open[e.target.id] = e.target.open; }, true);
const person = () => S.data.donors.find(d => d.key === S.who);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.who) { const k = drawRows.list[+b.dataset.who].key; S.who = narrow.matches && S.who === k ? null : k; drawRows(); $(`[data-who="${b.dataset.who}"]`)?.focus({ preventScroll: true }); if (narrow.matches && S.who) $(`[data-who="${b.dataset.who}"]`).scrollIntoView({ block: 'start' }); }
  else if (b.id === 'l-ru' || b.id === 'l-en') { S.lang = b.id.slice(2); S.chosen = true; draw(); }
  else if (b.id === 'sample') { take(sampleCSV(), '*', true); draw(); }
  else if (b.id === 'demo') { take(sampleCSV(), '*', true); go('letters'); }
  else if (b.id === 'copy') { const d = person(); copy(letter(d)); S.copied = d.key; drawRows(); $('#mark')?.focus({ preventScroll: true }); }
  else if (b.id === 'save') save();
  else if (b.id === 'mark') { const k = S.who; if (S.sent.has(k)) S.sent.delete(k); else { S.sent.add(k); const i = drawRows.list.findIndex(d => d.key === k), n = [...drawRows.list.slice(i + 1), ...drawRows.list.slice(0, i)].find(d => !S.sent.has(d.key)); if (n) S.who = n.key; } S.saved = !S.sent.size; drawRows(); }
});
const clamp = (v, lo, hi, d) => Number.isFinite(+v) && v !== '' ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'file') { if (el.files[0]) open(el.files[0]); }
  else if (d.col) { S.col[d.col] = +el.value; count(); draw(); $('#col-' + d.col)?.focus(); }
  else if (el.id === 'order') { S.order = el.value; count(); draw(); $('#order')?.focus(); }
  else if (d.news !== undefined) { S.news[d.news] = el.value; $('#news summary').textContent = t().newsH(animals().filter(a => S.news[a.id]).map(a => a.name).join(', ')); drawRows(); }
  else if (el.id === 'limit') { el.value = S.limit = clamp(el.value, 1, 5000, 200); $('#f-set summary').textContent = t().setH(num(S.limit)); drawRows(); }
  else if (el.id === 'rest') { el.value = S.rest = clamp(el.value, 0, 24, 3); drawRows(); }
  else if (el.id === 'link') { S.link = /^https?:\/\/\S+$/i.test(el.value.trim()) ? el.value.trim() : ''; el.value = S.link; $('#note').innerHTML = note(); drawRows(); }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; drawRows(); } });
for (const n of ['dragover', 'dragleave', 'drop']) document.addEventListener(n, e => { e.preventDefault(); $('#drop')?.classList.toggle('over', n === 'dragover'); if (n === 'drop' && e.dataTransfer.files[0]) { const f = e.dataTransfer.files[0]; go('donors'); open(f); } });
addEventListener('storage', e => { if (e.key === Campaign.shared.KEY) { drawRows(); const f = $('#link'); if (f) { f.placeholder = Campaign.shared.get() ? t().auto : 'https://'; $('#note').innerHTML = note(); } } }); // the fundraiser was shared or closed in its tab
addEventListener('beforeunload', e => { if (!S.saved) e.preventDefault(); });
narrow.addEventListener('change', drawRows);
window.name = 'ptb-list'; // lets step 1 come back to this very tab, with the table still in it
S.tab = where();
draw();
}
