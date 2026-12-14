// Проверка содержания на формат: node tools/check.mjs
// Наборы заданий (js/data/sNN.js), рисунки для Teil 2, фразы голосового тренажёра и его расписание повторений.
import { SETS, PLANS, BILDER } from '../js/data/index.js';
import { SCENE_IDS, scene } from '../js/data/scenes.js';
import { DRILLS, PROFILE } from '../js/data/phrases.js';
import { SCHULE } from '../js/data/schule.js';
import * as TR from '../js/trainer.js';
import { existsSync, statSync } from 'node:fs';

// То, что синтезатор речи читает неправильно, а распознавание речи не может сверить
const TTS_BAD = [[/\d{1,2}[.:]\d{2}\s*Uhr/, 'время пишется «14 Uhr 30»'], [/\d,\d{2}\s*(Euro|€)|€/, 'цена пишется «12 Euro 50»'],
  [/\b(z\. ?B\.|ca\.|Str\.|Nr\.|Tel\.|bzw\.|usw\.|Dr\.|inkl\.)/, 'сокращение'], [/[()\[\]\/<>]|&\w+;/, 'скобки, косая черта или разметка']];
const count = t => t.split(/\s+/).filter(Boolean).length;
let bad = 0;
const ids = new Set(), scenes = new Set(), asks = new Map();

for (const s of SETS) {
  const err = [], warn = [], need = (ok, msg) => { if (!ok) err.push(msg); };
  need(/^s\d\d$/.test(s.id || '') && !ids.has(s.id), `id должен быть вида s07 и не повторяться: «${s.id}»`); ids.add(s.id);
  need(/^Set \d+$/.test(s.title || ''), 'title должен быть «Set N»');
  need(typeof s.about === 'string' && s.about.length > 10, 'нет about');
  for (const part of ['t1', 't2', 't3']) {
    const t = s[part], T = `Teil ${part[1]}`;
    if (!t) { err.push(`${T}: нет`); continue; }
    const ok = Array.isArray(t.sample) && t.sample.length && t.sample.every(l => Array.isArray(l) && /^[fm]\d$/.test(l[0]) && typeof l[1] === 'string' && l[1].trim().length > 3);
    need(ok, `${T}: sample должен быть списком [код f1/m1…, текст]`);
    if (!ok) continue;
    const codes = [...new Set(t.sample.map(l => l[0]))], text = t.sample.map(l => l[1]).join(' ');
    need(codes.length === 2, `${T}: в образце должно быть два говорящих`);
    need(t.sample.every((l, i) => !i || l[0] !== t.sample[i - 1][0]), `${T}: две реплики подряд у одного говорящего`);
    for (const [re, msg] of TTS_BAD) if (re.test(text)) warn.push(`${T}: ${msg} — «${text.match(re)[0]}»`);
    if (part !== 't3') {
      need(Array.isArray(t.ask) && t.ask.length === 2 && t.ask.every(q => typeof q === 'string' && q.trim().endsWith('?')), `${T}: ask — два вопроса`);
      need(t.sample.length === 5, `${T}: образец — рассказ, вопрос, ответ, вопрос, ответ (5 реплик), а не ${t.sample.length}`);
      // вопросы экзаменатора в образце — те же, что в задании (допустимо вводное «Danke.» / «Und …»)
      const norm = q => q.toLowerCase().replace(/[^a-zäöüß ]/g, '').trim();
      (t.ask || []).forEach((q, i) => { const said = norm(t.sample[1 + 2 * i]?.[1] || ''); need(said.endsWith(norm(q)) || said.includes(norm(q).split(' ').slice(1).join(' ')), `${T}: вопрос ${i + 1} в образце не совпадает с ask`); });
      const first = count(t.sample[0][1]);
      if (first < 55 || first > 110) warn.push(`${T}: первый рассказ — ${first} слов, обычно 70–90`);
      for (const q of t.ask || []) { if (asks.has(q)) warn.push(`${T}: вопрос «${q}» уже есть в ${asks.get(q)}`); asks.set(q, s.id); }
    }
    if (part === 't2') {
      need(SCENE_IDS.includes(t.scene) && scene(t.scene).startsWith('<svg'), `Teil 2: нет рисунка «${t.scene}»`);
      need(!scenes.has(t.scene), `Teil 2: рисунок «${t.scene}» уже занят другим набором`); scenes.add(t.scene);
      if (t.img) { const f = new URL('../assets/' + t.img, import.meta.url); need(existsSync(f), `Teil 2: нет файла assets/${t.img}`); if (existsSync(f) && statSync(f).size > 200000) warn.push(`Teil 2: фото ${t.img} больше 200 КБ`); }
      need(typeof t.topic === 'string' && t.topic.startsWith('Thema: '), 'Teil 2: topic должен начинаться с «Thema: »');
      need(typeof t.pic === 'string' && t.pic.length > 60, 'Teil 2: нет описания рисунка pic (его получает ИИ)');
    }
    if (part === 't3') {
      need(typeof t.title === 'string' && typeof t.task === 'string' && t.task.length > 40, 'Teil 3: нет title или task');
      need(Array.isArray(t.points) && t.points.length === 5, 'Teil 3: должно быть пять пунктов');
      need(t.who && codes.every(c => t.who[c]), 'Teil 3: нет имён говорящих (who)');
      need(t.sample.length >= 10 && t.sample.length <= 14, `Teil 3: в диалоге ${t.sample.length} реплик, нужно 10–14`);
      need(/^also\b/i.test(t.sample.at(-1)[1].replace(/^[^.!?]*[.!?]\s*/, '')) || /\balso\b/i.test(t.sample.at(-1)[1]), 'Teil 3: последняя реплика должна подводить итог («Also …»)');
    }
  }
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} ${s.id} — ${s.title}`);
  for (const e of err) console.log('   ✗ ' + e);
  for (const w of warn) console.log('   ! ' + w);
  if (err.length) bad++;
}

for (const s of PLANS) {
  const err = [], warn = [], need = (ok, msg) => { if (!ok) err.push(msg); }, t = s.t3 || {};
  need(/^p\d\d$/.test(s.id || '') && !ids.has(s.id), `id должен быть вида p03 и не повторяться: «${s.id}»`); ids.add(s.id);
  const ok = Array.isArray(t.sample) && t.sample.every(l => Array.isArray(l) && /^[fm]\d$/.test(l[0]) && typeof l[1] === 'string' && l[1].trim().length > 3);
  need(ok, 'sample должен быть списком [код f1/m1, текст]');
  if (ok) {
    const codes = [...new Set(t.sample.map(l => l[0]))], text = t.sample.map(l => l[1]).join(' ');
    need(codes.length === 2, 'в образце должно быть два говорящих');
    need(t.sample.every((l, i) => !i || l[0] !== t.sample[i - 1][0]), 'две реплики подряд у одного говорящего');
    for (const [re, msg] of TTS_BAD) if (re.test(text)) warn.push(`${msg} — «${text.match(re)[0]}»`);
    need(typeof t.title === 'string' && typeof t.task === 'string' && t.task.length > 40, 'нет title или task');
    need(Array.isArray(t.points) && t.points.length === 5, 'должно быть пять пунктов');
    need(t.who && codes.every(c => t.who[c]), 'нет имён говорящих (who)');
    need(t.sample.length >= 10 && t.sample.length <= 14, `в диалоге ${t.sample.length} реплик, нужно 10–14`);
    need(/\balso\b/i.test(t.sample.at(-1)[1]), 'последняя реплика должна подводить итог («Also …»)');
    need(!SETS.some(x => x.t3.title === t.title), 'такое задание уже есть в наборах');
  }
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} ${s.id} — ${t.title}`);
  for (const e of err) console.log('   ✗ ' + e);
  for (const w of warn) console.log('   ! ' + w);
  if (err.length) bad++;
}

const imgs = new Set(SETS.map(s => s.t2.img));
for (const s of BILDER) {
  const err = [], warn = [], need = (ok, msg) => { if (!ok) err.push(msg); }, t = s.t2 || {}, B = s.bild || {};
  need(/^b\d\d$/.test(s.id || '') && !ids.has(s.id), `id должен быть вида b03 и не повторяться: «${s.id}»`); ids.add(s.id);
  const ok = Array.isArray(t.sample) && t.sample.length === 5 && t.sample.every(l => Array.isArray(l) && /^[fm]\d$/.test(l[0]) && typeof l[1] === 'string' && l[1].trim().length > 3);
  need(ok, 'sample — рассказ, вопрос, ответ, вопрос, ответ (5 реплик)');
  need(Array.isArray(t.ask) && t.ask.length === 2 && t.ask.every(q => typeof q === 'string' && q.trim().endsWith('?')), 'ask — два вопроса');
  if (ok) {
    const text = t.sample.map(l => l[1]).join(' ');
    need(new Set(t.sample.map(l => l[0])).size === 2 && t.sample.every((l, i) => !i || l[0] !== t.sample[i - 1][0]), 'в образце два говорящих по очереди');
    (t.ask || []).forEach((q, i) => need(t.sample[1 + 2 * i][1] === q, `вопрос ${i + 1} в образце не совпадает с ask`));
    for (const [re, msg] of TTS_BAD) if (re.test(text)) warn.push(`${msg} — «${text.match(re)[0]}»`);
    const first = count(t.sample[0][1]);
    if (first < 55 || first > 110) warn.push(`первый рассказ — ${first} слов, обычно 70–90`);
    for (const q of t.ask || []) { if (asks.has(q)) warn.push(`вопрос «${q}» уже есть в ${asks.get(q)}`); asks.set(q, s.id); }
  }
  const f = new URL('../assets/' + t.img, import.meta.url);
  need(t.img && existsSync(f), `нет файла assets/${t.img}`); need(!imgs.has(t.img), `фото ${t.img} уже занято`); imgs.add(t.img);
  if (t.img && existsSync(f) && statSync(f).size > 200000) warn.push(`фото ${t.img} больше 200 КБ`);
  need(typeof t.topic === 'string' && t.topic.startsWith('Thema: '), 'topic должен начинаться с «Thema: »');
  need(typeof t.pic === 'string' && t.pic.length > 60, 'нет описания фото pic (его получает ИИ)');
  need(Array.isArray(B.words) && B.words.length >= 8 && B.words.every(w => Array.isArray(w) && w.length === 2 && w.every(x => typeof x === 'string' && x.trim())), 'bild.words — не меньше восьми пар [немецкий, русский]');
  need(Array.isArray(B.ex) && B.ex.length === 6 && B.ex.every(x => typeof x === 'string' && x.trim().length > 10), 'bild.ex — пример на каждый из шести шагов');
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} ${s.id} — ${t.topic}`);
  for (const e of err) console.log('   ✗ ' + e);
  for (const w of warn) console.log('   ! ' + w);
  if (err.length) bad++;
}

// Тренажёр фраз: формат фраз, принятые формулировки и расписание повторений
const seen = new Set(), dIds = new Set();
let phrases = 0, variants = 0;
for (const d of DRILLS) {
  const err = [], keys = new Set();
  if (!/^d\d$/.test(d.id) || dIds.has(d.id)) err.push('id блока должен быть вида d3 и не повторяться'); dIds.add(d.id);
  if (!d.title || !d.ru || !Array.isArray(d.items) || d.items.length < 5) err.push('нужны title, ru и не меньше пяти фраз');
  for (const it of d.items || []) {
    phrases++;
    const at = `«${it.k}»`;
    if (!/^[a-z]+$/.test(it.k || '') || keys.has(it.k)) { err.push(`ключ фразы — строчные латинские буквы, без повторов: ${at}`); continue; } keys.add(it.k);
    if (typeof it.de !== 'string' || typeof it.ru !== 'string' || !it.ru.trim()) { err.push(`${at}: нужны de и ru`); continue; }
    for (const t of [it.de, ...(it.ok || [])]) {
      if (/\d|…|\.\.\.|[\/()]/.test(t)) err.push(`${at}: цифры, пропуск или скобки: «${t}»`);
      if (!/[.!?]$/.test(t)) err.push(`${at}: нет точки в конце: «${t}»`);
    }
    if (/[\[\]|]/.test(it.de)) err.push(`${at}: в образце de не должно быть вариантов в скобках`);
    if (it.q != null && (typeof it.q !== 'string' || !/[.!?]$/.test(it.q))) err.push(`${at}: реплика q должна быть предложением`);
    const p = TR.phrase(`${d.id}.${it.k}`);
    variants += p.accept.length;
    if (p.accept.length > 80) err.push(`${at}: слишком много сочетаний (${p.accept.length})`);
    for (const v of p.accept) {
      if (/[\[\]{}|]/.test(v)) err.push(`${at}: не раскрылись скобки: «${v}»`);
      if (/\s[,.?!]|,,|\s\s/.test(v)) err.push(`${at}: лишний пробел или запятая: «${v}»`);
      if (!TR.judge(p, v).ok) err.push(`${at}: формулировка не засчитывается сама себе: «${v}»`);
    }
    if (count(p.de) > 16) err.push(`${at}: слишком длинная для одной реплики (${count(p.de)} слов)`);
    if (TR.judge(p, 'Guten Tag').ok || TR.judge(p, '').ok) err.push(`${at}: засчитывается посторонняя фраза`);
    if (!/tr-gap/.test(TR.gapText(p.de))) err.push(`${at}: в тексте с пропусками нет пропусков`);
    if (seen.has(p.de)) err.push(`повтор: «${p.de}»`); seen.add(p.de);
  }
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} ${d.id} — ${d.title}: фраз ${d.items?.length}`);
  for (const e of err) console.log('   ✗ ' + e);
  if (err.length) bad++;
}
// «Мои данные»: любая страна и любые варианты из списков дают фразы без дыр
{
  const err = [];
  for (const l of [...PROFILE.lands.map(x => ({ land: x[0] })), { land: 'other', aus: 'Serbien', inl: 'in Serbien' }, { land: 'other' }, { land: 'ua', hobby: 5, kinder: 'ein Kind', seit: 'seit einem Jahr' }])
    for (const it of DRILLS[0].items) { const p = TR.phrase('d1.' + it.k, l); if (p.accept.some(v => /[{}\[\]]|undefined/.test(v))) err.push(`${l.land}: «${p.de}»`); }
  const one = TR.phrase('d1.familie', { kinder: 'ein Kind' }), yr = TR.phrase('d1.herkunft', { seit: 'seit einem Jahr' });
  if (!TR.judge(one, 'ich bin verheiratet und habe 1 Kind').ok) err.push('«1 Kind» должно засчитываться как «ein Kind»');
  if (!TR.judge(yr, 'ich komme aus der Ukraine und lebe seit 1 Jahr in Deutschland').ok) err.push('«seit 1 Jahr» должно засчитываться');
  if (!TR.judge(TR.phrase('d1.herkunft'), 'Ich komme aus der Ukraine und wohne seit 2 Jahren in Deutschland').ok) err.push('«seit 2 Jahren» и wohne должны засчитываться');
  if (TR.judge(TR.phrase('d5.nicht'), 'Am Sonntag kann ich leider nicht').ok) err.push('Sonntag вместо Samstag не должно засчитываться');
  { // свой текст: разбиение на предложения и блок вместо «sich vorstellen»
    const s = TR.sentences('Hallo! Ich heiße Anna Kowalska. Ich bin am 5. Mai 1990 geboren.\nIch wohne seit zwei Jahren in Kassel, ich arbeite als Verkäuferin in einem großen Supermarkt, und in meiner Freizeit gehe ich gern mit meinen Kindern spazieren.');
    if (s.length !== 4 || s[0] !== 'Hallo! Ich heiße Anna Kowalska.' || !/5\. Mai 1990/.test(s[1])) err.push('свой текст: предложения разбиты не так: ' + JSON.stringify(s));
    const n0 = TR.ALL.length;
    TR.setOwn({ on: true, text: s.join(' ') });
    const mine = TR.ALL.filter(x => x.d.id === 'mt');
    if (mine.length !== 4 || TR.ALL.some(x => x.d.id === 'd1')) err.push('свой текст должен заменять блок d1');
    const p = TR.phrase(mine[1].key);
    if (!TR.judge(p, 'ich bin am 5 Mai 1990 geboren').ok || p.steps.length !== 3) err.push('предложение своего текста должно сверяться и идти три ступени');
    const key = mine[0].key; TR.setOwn({ on: true, text: s[0] + ' Ich komme aus Polen.' });
    if (TR.ALL.filter(x => x.d.id === 'mt')[0].key !== key) err.push('ключ неизменённого предложения должен сохраняться');
    TR.setOwn({ on: false, text: s.join(' ') });
    if (TR.ALL.length !== n0 || TR.ownOn()) err.push('выключенный свой текст должен возвращать готовые блоки');
    if (!/class="miss">E-Mail/.test(TR.marked('Meine E-Mail ist neu', TR.compare('Meine E-Mail ist neu', 'meine ist neu').marks))) err.push('отметки слов с дефисом');
  }
  { // числа словами и цифрами, запомненный вариант распознавания в своём тексте
    const C = (target, heard) => TR.compare(target, heard).ok;
    if (!C('Sie sind neun und achtzehn Jahre alt', 'sie sind 9 und 18 Jahre alt')) err.push('«18» должно засчитываться как «achtzehn»');
    if (!C('Ich bin 44 Jahre alt', 'ich bin vierundvierzig Jahre alt')) err.push('«vierundvierzig» должно засчитываться как «44»');
    if (!C('Ich bin seit 1 Jahr hier', 'ich bin seit einem Jahr hier')) err.push('«einem Jahr» должно засчитываться как «1 Jahr»');
    if (C('Ich habe drei Kinder', 'ich habe zwei Kinder')) err.push('другое число засчитываться не должно');
    const text = 'Wir wohnen in Polen, in Rzeszów.', own = { on: true, text };
    TR.setOwn(own); const key = TR.ALL.find(x => x.d.id === 'mt').key;
    if (TR.judge(TR.phrase(key), 'wir wohnen in Polen in Schöffe').ok) err.push('неузнанное название без подтверждения засчитываться не должно');
    own.alt = { [key.slice(3)]: ['wir wohnen in Polen in Schöffe'] }; TR.setOwn(own);
    if (!TR.judge(TR.phrase(key), 'wir wohnen in Polen in Schöffe').ok) err.push('подтверждённый вариант распознавания должен засчитываться');
    TR.setOwn(null);
  }
  { // распознавание: выпавшее слово, почти совпавшее слово, слитное написание, варианты распознавания
    const C = (target, heard) => TR.compare(target, heard).ok;
    if (!C('Am Samstag kann ich leider nicht', 'am Samstag kann leider nicht')) err.push('одно выпавшее слово во фразе из шести должно прощаться');
    if (C('Am Samstag kann ich leider nicht', 'am Samstag kann leider')) err.push('два выпавших слова во фразе из шести прощаться не должны');
    if (C('Ich komme aus Polen', 'ich komme Polen')) err.push('в короткой фразе выпавшее слово прощаться не должно');
    if (!C('Ich gehe mit einem Freund ins Kino', 'ich gehe mit einen Freund ins Kino')) err.push('«einen» вместо «einem» — погрешность распознавания');
    if (C('Ich bin müde', 'ich ist müde')) err.push('короткие слова должны сверяться точно');
    if (!C('Ich besuche einen Deutschkurs', 'ich besuche einen Deutsch Kurs')) err.push('«Deutsch Kurs» должно засчитываться как «Deutschkurs»');
    if (!C('Ich möchte Sie kennen lernen', 'ich möchte Sie kennenlernen')) err.push('«kennenlernen» должно засчитываться как «kennen lernen»');
    const r = TR.judge(TR.phrase('d5.nicht'), 'Am Sonntag kann ich leider nicht', ['Am Samstag kann ich leider nicht']);
    if (!r.ok || !/Samstag/.test(r.heard)) err.push('подходящий вариант распознавания должен идти в счёт');
  }
  if (!TR.judge(TR.phrase('d4.samstag'), 'wir könnten am Samstag feiern').ok) err.push('другая формулировка предложения должна засчитываться');
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} Мои данные и сверка`);
  for (const e of err) console.log('   ✗ ' + e);
  if (err.length) bad++;
}
// Расписание: новая фраза проходит все ступени за один заход и приходит завтра; дальше интервалы растут, ошибка их сокращает
{
  const err = [], st = {}, day = 1000, need = (ok, msg) => { if (!ok) err.push(msg); };
  let s = TR.startSession(st, day), guard = 0;
  need(s && s.queue.length === TR.NEW_PER, `первый заход — ${TR.NEW_PER} новых фраз`);
  const first = s.queue[0], steps = TR.phrase(first).steps.length;
  while (s.queue.length && guard++ < 500) TR.answer(s, st, true);
  need(s.done === TR.NEW_PER && guard === TR.NEW_PER * steps, `каждая фраза должна пройти ${steps} ступени: ответов ${guard}`);
  need(st.tr[first].b === 1 && st.tr[first].due === day + 1, 'пройденная фраза приходит на повторение завтра');
  need(!TR.plan(st, day).rev.length && TR.plan(st, day + 1).due === TR.NEW_PER, 'завтра к повторению — все вчерашние');
  s = TR.startSession(st, day + 1); TR.answer(s, st, true);
  need(st.tr[first].b === 2 && st.tr[first].due === day + 1 + 3, 'после первого повторения — через три дня');
  s = TR.startSession(st, day + 4, 'd1');
  need(s.queue.includes(first) && s.queue[0] !== first && s.rev.has(first), 'к повторению идут все просроченные, самые давние — первыми');
  s.queue = [first, ...s.queue.filter(k => k !== first)];
  TR.answer(s, st, false);
  need(st.tr[first].b === 1 && st.tr[first].s === steps - 2 && s.queue.indexOf(first) === Math.min(2, s.queue.length - 1), 'ошибка на повторении: ящик и ступень назад, фраза возвращается через две карточки');
  while (s.queue.length && guard++ < 1000) TR.answer(s, st, true);
  need(st.tr[first].due === day + 5, 'исправленная фраза приходит завтра');
  const all = {}; for (const x of TR.ALL) all[x.key] = { s: 3, b: 5, due: day + 30 };
  const free = TR.startSession({ tr: all }, day, 'd2');
  need(free?.free && free.queue.length === DRILLS[1].items.length, 'когда в блоке всё пройдено — свободное повторение');
  const before = JSON.stringify(all); TR.answer(free, { tr: all }, false); TR.answer(free, { tr: all }, true);
  need(JSON.stringify(all) === before, 'свободное повторение не меняет расписание');
  need(TR.startSession({}, day, 'zz') === null, 'пустой блок — нет захода');
  for (const view of [TR.homeView(st, day, { canDictate: true }), TR.meView(), TR.cardView(TR.current(TR.startSession(st, day + 9), st), { phase: 'ask' }, TR.startSession(st, day + 9), { canDictate: true })])
    need(view.body.length > 50 && typeof view.bar === 'string', 'экран не собрался');
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} Расписание повторений`);
  for (const e of err) console.log('   ✗ ' + e);
  if (err.length) bad++;
}
{ // Schule: темы и упражнения
  const err = [], ids = new Set(), all = new Set();
  for (const t of SCHULE) {
    if (!/^[a-z0-9]{1,5}$/.test(t.id || '') || ids.has(t.id)) err.push(`id темы: «${t.id}»`); ids.add(t.id);
    if (!t.title || !t.ru || !Array.isArray(t.rule) || t.rule.length < 2 || !Array.isArray(t.ex) || t.ex.length < 2) err.push(`${t.id}: нет названия, правила или примеров`);
    if (!Array.isArray(t.drills) || t.drills.length < 8 || t.drills.length > 10) { err.push(`${t.id}: упражнений должно быть от восьми до десяти`); continue; }
    for (const [cue, de, ...alt] of t.drills) {
      if (!cue || !/[а-я]/i.test(cue)) err.push(`${t.id}: задание без русского текста — «${de}»`);
      for (const v of [de, ...alt]) {
        if (!v || /\d|[а-яё]/i.test(v) || count(v) > 14 || !/[.?!]$/.test(v)) err.push(`${t.id}: «${v}» — цифры, кириллица, длиннее 14 слов или без точки`);
        for (const [re, msg] of TTS_BAD) if (re.test(v || '')) err.push(`${t.id}: ${msg} — «${v}»`);
      }
      if (all.has(de)) err.push(`${t.id}: повтор «${de}»`); all.add(de);
      const p = TR.phrase(`G${t.id}.${TR.schoolKey(de)}`);
      if (!p || !TR.judge(p, de).ok || alt.some(a => !TR.judge(p, a).ok)) err.push(`${t.id}: «${de}» не засчитывается`);
    }
  }
  const st = { fl: TR.errLog([{ bad: 'weil es ist billig', de: 'Weil es billig ist.', t: 'nv' }, { bad: 'weil es ist billig', de: 'Weil es billig ist.', t: 'nv' }, { bad: 'ich gut', de: 'Ich bin gut.', t: 'zzz' }, { bad: 'es ist gut', de: 'Ja, es ist gut.', t: 'nv' }], []).log };
  if (st.fl.length !== 2 || st.fl.filter(e => e.t === 'nv').length !== 1 || st.fl.filter(e => e.t === 'x').length !== 1) err.push('журнал ошибок: повтор и неизменённая фраза не должны считаться, неизвестная тема — «другое»');
  const S = TR.schoolStats(st, TR.today());
  if (S.length !== SCHULE.length || S.find(t => t.id === 'nv').n !== 1) err.push('счёт ошибок по темам');
  if (TR.plan({}, TR.today()).keys.some(k => k.startsWith('G')) || TR.stats({}, TR.today()).blocks.some(b => b.id.startsWith('G'))) err.push('упражнения школы не должны попадать в общий тренажёр');
  if (TR.plan({}, TR.today(), 'Gnv').keys.length !== 6) err.push('в заход темы должно входить шесть новых упражнений');
  console.log(`${err.length ? 'ОШИБКА' : 'ok    '} Schule: тем ${SCHULE.length}, упражнений ${all.size}`);
  for (const e of err) console.log('   ✗ ' + e);
  if (err.length) bad++;
}
console.log(bad ? `Ошибок: ${bad}` : `Всё в порядке: наборов ${SETS.length}, фраз в тренажёре ${phrases}, принятых формулировок ${variants}`);
process.exit(bad ? 1 : 0);
