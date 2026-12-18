// Приложение «Sprechen B1»: тренировка устной части DTZ. Здесь разметка экранов (показывает их app.js):
// главный экран, тренажёр фраз (trainer.js), задания по наборам, прогон экзамена, справочник фраз и настройки.
// Ключа с ответами здесь нет, поэтому проверка другая: запись и самопроверка по списку, образец ответа, а при наличии ключа ИИ — разбор текста.
// Каждая функция …View возвращает { title, body, bar, pos }: заголовок, середину экрана, нижние кнопки и надпись справа в шапке.
import { SETS, PLANS, BILDER, REDEMITTEL } from './data/index.js';
import { scene } from './data/scenes.js';
import { BILD, STEPS } from './data/bild.js';
import { RTYPES, LINES } from './data/react.js';
import { SCHULE } from './data/schule.js';
import * as TR from './trainer.js';
import * as V from './voicein.js';

export { SETS };
// Случайный вариант прогона: «mix:s03-s07-s01» — Teil 1, 2 и 3 из разных наборов. Для экранов это обычный набор; src говорит, чьё каждое задание.
export const MIX = 'mix:';
const ALL = [...SETS, ...PLANS, ...BILDER]; // PLANS — задания только с Teil 3, BILDER — только с Teil 2
const PHOTO = [...SETS, ...BILDER]; // всё, у чего есть фотография
export const soloTitle = set => (set.t1 ? '' : set.t3 ? set.t3.title : set.t2.topic.replace(/^Thema:\s*/, '')); // название задания вне набора
export function setOf(id) {
  if (!String(id).startsWith(MIX)) return ALL.find(s => s.id === id);
  const src = Object.fromEntries(id.slice(MIX.length).split('-').map((s, i) => [ORDER[i], s])), part = p => ALL.find(s => s.id === src[p])?.[p];
  return ORDER.every(part) ? { id, title: 'Zufall', about: '', src, t1: part('t1'), t2: part('t2'), t3: part('t3') } : undefined;
}
export const srcOf = (id, part) => (String(id).startsWith(MIX) ? setOf(id)?.src[part] : id); // настоящий набор, которому принадлежит задание
export function mixId() {
  const mix = a => a.map(x => [Math.random(), x.id]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const a = mix(SETS)[0], b = mix(PHOTO).find(id => id !== a), c = mix([...SETS, ...PLANS]).find(id => id !== a && id !== b); // фото и планирование — из наборов и из дополнительных заданий
  return MIX + [a, b, c].join('-');
}
export const audioOf = (set, key) => set?.[key.split('.')[1]]?.sample; // ключ кнопки «Прослушать»: sp.t1 / sp.t2 / sp.t3
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

const PHOTOS = new URL('../assets/', import.meta.url).href; // адрес считается от этого файла, а не от страницы приложения
const KEYWORDS = ['Name', 'Geburtsort', 'Wohnort', 'Arbeit / Beruf', 'Familie', 'Sprachen'];
export const PARTS = {
  t1: {
    title: 'Teil 1 · Sich vorstellen', short: 'Teil 1', time: 'около 2 минут: минута рассказа и ответы на вопросы',
    instr: 'Stellen Sie sich vor. Erzählen Sie etwas über sich. Die Stichwörter helfen Ihnen. Danach stellt die Prüferin oder der Prüfer noch ein oder zwei Fragen.',
    ru: 'Расскажите о себе по опорным словам (все называть не обязательно), потом ответьте на вопросы экзаменатора.',
    who: { f: 'Kandidatin', m: 'Kandidat', x: ['Prüfer', 'Prüferin'] },
    checks: ['Рассказ шёл около минуты, без долгих пауз', 'Назвал(а) большинство пунктов: имя, откуда, где живу, семья, работа, языки', 'На каждый вопрос ответил(а) двумя-тремя предложениями, а не одним словом',
      'Были связки: weil, deshalb, aber, und dann', 'Прошедшее время без запинки: ich bin gekommen, ich habe gearbeitet'],
  },
  t2: {
    title: 'Teil 2 · Über Erfahrungen sprechen', short: 'Teil 2', time: 'около 3 минут: описание и свой опыт',
    instr: 'Sehen Sie sich das Bild an. Erzählen Sie: Was sehen Sie? Was für eine Situation zeigt das Bild? Danach sprechen Sie über Ihre eigenen Erfahrungen.',
    ru: 'Опишите картинку и ситуацию: сначала что видно, потом что это за ситуация. Затем экзаменатор задаёт один-два вопроса о вашем опыте; часто спрашивают, как это устроено в вашей стране. Сами сравнивать с родиной не обязаны — но если спросили, ответьте двумя-тремя предложениями.',
    who: { f: 'Kandidatin', m: 'Kandidat', x: ['Prüfer', 'Prüferin'] },
    checks: ['Сказал(а), кто на картинке, где они и что делают', 'Было предположение: ich glaube, vielleicht, wahrscheinlich', 'Рассказал(а) о своём опыте — с примером из жизни',
      'На вопрос о своей стране (если его задали) ответил(а): bei uns …, in meiner Heimat …', 'Говорил(а) полторы-две минуты без долгих пауз'],
  },
  t3: {
    title: 'Teil 3 · Gemeinsam etwas planen', short: 'Teil 3', time: 'около 6 минут на двоих',
    instr: 'Planen Sie gemeinsam mit Ihrer Partnerin oder Ihrem Partner. Sprechen Sie über die Punkte auf dem Blatt, machen Sie Vorschläge und reagieren Sie auf die Vorschläge Ihres Partners.',
    ru: 'Это диалог: предлагайте, спрашивайте мнение, соглашайтесь или возражайте и в конце договоритесь. Без партнёра говорите свою половину: предложение по каждому пункту и вопрос собеседнику.',
    checks: ['Прошёл(ла) по всем пунктам задания', 'Предлагал(а): wir könnten …, ich schlage vor, dass …, wie wäre es, wenn …', 'Спрашивал(а) мнение партнёра: was meinst du? hast du Zeit?',
      'Соглашался(ась) или возражал(а) с причиной: gute Idee; das finde ich nicht so gut, weil …', 'В конце назвал(а), о чём договорились: also, wir machen es so …'],
  },
};
export const ORDER = ['t1', 't2', 't3'];

function taskHtml(set, part, exam = false) {
  const t = set[part];
  if (part === 't1') return `<div class="sx-board" lang="de"><h3>Stichwörter</h3><p>${KEYWORDS.join(' · ')}</p></div>${exam ? '' : `
<p class="sx-q" lang="de"><b>Fragen der Prüferin / des Prüfers:</b></p><ul class="sx-list" lang="de">${t.ask.map(q => `<li>${q}</li>`).join('')}</ul>`}`;
  if (part === 't2') return `<div class="sx-photo">${t.img ? `<img src="${PHOTOS}${t.img}" alt="Bild zur Aufgabe" width="900" height="600">` : scene(t.scene)}</div>
<p class="sx-q" lang="de"><b>${t.topic}</b></p>${exam ? '' : `<ul class="sx-list" lang="de"><li>Was sehen Sie auf dem Bild?</li><li>Was für eine Situation zeigt das Bild?</li></ul>
<p class="sx-q" lang="de"><b>Ihre Erfahrungen:</b></p><ul class="sx-list" lang="de">${t.ask.map(q => `<li>${q}</li>`).join('')}</ul>`}`;
  return `<div class="sx-board" lang="de"><h3>${t.title}</h3><p>${t.task}</p><p>${t.points.map(p => `– ${p}`).join('<br>')}<br>– …</p></div>`;
}
// То же задание простым текстом — для запроса к ИИ
export function taskText(set, part) {
  const t = set[part];
  if (part === 't1') return `Teil 1 «Sich vorstellen». Stichwörter: ${KEYWORDS.join(', ')}. Nachfragen des Prüfers: ${t.ask.join(' ')}`;
  if (part === 't2') return `Teil 2 «Über Erfahrungen sprechen». ${t.topic}. Auf dem Bild: ${t.pic} Aufgaben: Was sehen Sie auf dem Bild? Was für eine Situation zeigt das Bild? Fragen zu eigenen Erfahrungen: ${t.ask.join(' ')}`;
  return `Teil 3 «Gemeinsam etwas planen». Situation: ${t.task} Punkte: ${t.points.join(' ')}`;
}

function names(set, part) {
  const t = set[part], codes = [...new Set(t.sample.map(l => l[0]))];
  if (t.who) return t.who;
  const w = PARTS[part].who; // в Teil 1–2 первым говорит кандидат, второй голос — экзаменатор
  return Object.fromEntries(codes.map((c, i) => [c, i ? w.x[c[0] === 'm' ? 0 : 1] : w[c[0]]]));
}
export function sampleHtml(set, part) {
  const who = names(set, part);
  return `<p class="sx-play"><button data-sp="play">▶ Прослушать</button><span class="sx-now"></span></p>
<div class="sx-script" lang="de">${set[part].sample.map(([c, t]) => `<p><b>${who[c]}:</b> ${t}</p>`).join('')}</div>`;
}

const count = (st, part) => PARTS[part].checks.filter((_, i) => st.chk?.[`${part}.${i}`]).length;
export const countText = (st, part) => `отмечено ${count(st, part)} из ${PARTS[part].checks.length}`;
// задание считается сделанным, когда по нему есть самопроверка, текст ответа или разбор
export const taskDone = (st, part) => !!(count(st, part) || st.txt?.[part] || st.ai?.[part]);
const doneTotal = ctx => SETS.reduce((n, s) => n + ORDER.filter(p => taskDone(ctx.st(s.id), p)).length, 0);
const sec1 = ms => (ms / 1000).toFixed(1).replace('.', ',');
const dateRu = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

// ---------- главный экран раздела
// ctx: { st(id), day, md(text), hasKey(), blob(id, part), speechBox() }
export function hubView(ctx) {
  const st0 = ctx.st('sp00'), S = TR.stats(st0, ctx.day), P = TR.plan(st0, ctx.day), done = doneTotal(ctx), all = SETS.length * ORDER.length;
  const exams = SETS.filter(s => ctx.st(s.id).exam).length, bilder = PHOTO.filter(s => ctx.st(s.id).bild?.n).length;
  const item = (act, title, ru, state, pct) => `<button class="tr-block" ${act}><b lang="de">${title}</b><span>${ru}</span><span class="tr-st">${state}</span>${pct == null ? '' : `<i class="prog"><i style="width:${pct}%"></i></i>`}</button>`;
  let h = '<div class="tr-blocks">';
  h += item('data-sx="go" data-scr="home"', 'Phrasentrainer', 'Готовые фразы голосом: ступени запоминания и повторение по дням.', `${P.keys.length ? `сегодня ${P.keys.length}` : 'на сегодня всё'} · пройдено ${S.known} из ${S.total}`, Math.round(100 * S.known / S.total));
  h += item('data-sx="go" data-scr="sets"', 'Aufgaben', 'Восемь наборов по три задания: рассказ о себе, фотография, совместное планирование. Запись, самопроверка, разбор ИИ, образец; в Teil 3 — разговор с партнёром-ИИ.', `сделано ${done} из ${all}`, Math.round(100 * done / all));
  h += item('data-sx="go" data-scr="bsel"', 'Bild beschreiben', 'Описание фотографии по шагам: слова к картинке, шесть шагов с началом фраз, проверка ИИ по тому, что на фото.', bilder ? `пройдено картинок: ${bilder} из ${PHOTO.length}` : 'ещё не проходили', Math.round(100 * bilder / SETS.length));
  h += item('data-sx="react"', 'Reagieren', 'Быстрая реакция для Teil 3: партнёр говорит реплику, вы сразу отвечаете заданным способом — согласиться, возразить, переспросить, договориться.', st0.rx?.n ? `пройдено раундов: ${st0.rx.n}${st0.rx.ms ? ` · до ответа в среднем ${sec1(st0.rx.ms)} с` : ''}` : 'ещё не проходили');
  const fl = st0.fl || [], sch = TR.schoolStats(st0, ctx.day), schDone = sch.reduce((n, t) => n + t.known, 0), schAll = sch.reduce((n, t) => n + t.total, 0);
  h += item('data-sx="go" data-scr="schule"', 'Schule', 'Короткие уроки по вашим ошибкам: правило, примеры и упражнения голосом. Ошибки собираются из всех разборов ИИ.', `${fl.length ? `ошибок накоплено: ${fl.length} · ` : ''}упражнения: ${schDone} из ${schAll}`, Math.round(100 * schDone / schAll));
  h += item('data-sx="go" data-scr="exsel"', 'Prüfung', 'Три части подряд, как на экзамене: вопросы задаёт голос, идёт время, ответы превращаются в текст.', exams ? `пройдено наборов: ${exams} из ${SETS.length}` : 'ещё не проходили');
  h += item('data-sx="go" data-scr="ref"', 'Redemittel und Ablauf', 'Как проходит экзамен и готовые фразы для каждой части.', 'справочник');
  h += item('data-sx="go" data-scr="voice"', 'Einstellungen', 'Голос и скорость речи, проверка звука, ключ ИИ для разбора ответов.', ctx.hasKey() ? 'ключ ИИ задан' : 'ключ ИИ не задан');
  h += '</div>';
  if (ctx.install() !== 'done') h += '<p class="sx-inst"><button data-sx="install">⤓ Установить приложение</button><span class="muted">Отдельный значок на телефоне, работает во весь экран.</span></p>';
  const bar = P.keys.length ? `<button class="primary wide" data-sx="go" data-scr="home">Фразы на сегодня · ${P.keys.length}</button>` : '';
  return { title: 'Sprechen B1', body: h, bar, pos: '' };
}

export function setsView(ctx) {
  let h = '<p class="muted">В наборе три задания, как на экзамене. Правильного ответа нет, поэтому проверка такая: запишите себя и отметьте по списку, что получилось; сравните с образцом; а с ключом ИИ — получите разбор ошибок.</p>';
  for (const set of SETS) {
    const st = ctx.st(set.id);
    h += `<div class="sx-set"><p class="sx-set-t"><b lang="de">${set.title}</b><span lang="de">${esc(set.about)}</span></p><p class="sx-parts">`;
    h += ORDER.map(p => `<button data-sx="task" data-set="${set.id}" data-part="${p}"${taskDone(st, p) ? ' class="done"' : ''}>${taskDone(st, p) ? '✓ ' : ''}${PARTS[p].short}</button>`).join('') + '</p></div>';
  }
  h += '<h2>Weitere Bilder · Teil 2</h2><p class="muted">Ещё восемь фотографий с вопросами экзаменатора и образцом ответа. Они же есть в «Bild beschreiben» и в случайном варианте прогона.</p><div class="sx-set"><p class="sx-parts sx-plans">';
  h += BILDER.map(s => { const d = taskDone(ctx.st(s.id), 't2'); return `<button data-sx="task" data-set="${s.id}" data-part="t2" lang="de"${d ? ' class="done"' : ''}>${d ? '✓ ' : ''}${esc(soloTitle(s))}</button>`; }).join('') + '</p></div>';
  h += '<h2>Weitere Planungsaufgaben · Teil 3</h2><p class="muted">Ещё восемь заданий на совместное планирование — для разговора с партнёром-ИИ. Они же попадают в случайный вариант прогона.</p><div class="sx-set"><p class="sx-parts sx-plans">';
  h += PLANS.map(s => { const d = taskDone(ctx.st(s.id), 't3'); return `<button data-sx="task" data-set="${s.id}" data-part="t3" lang="de"${d ? ' class="done"' : ''}>${d ? '✓ ' : ''}${esc(s.t3.title)}</button>`; }).join('') + '</p></div>';
  return { title: 'Aufgaben', body: h, bar: '', pos: '' };
}

// ---------- экран задания: задание сверху, под ним запись, самопроверка, текст с разбором и образец; кнопки микрофона — в нижней полосе
export function taskView(set, part, ctx) {
  const P = PARTS[part], st = ctx.st(set.id), url = ctx.blob(set.id, part), i = ORDER.indexOf(part);
  let h = `<p class="sx-instr" lang="de">${P.instr}<span lang="ru">${P.ru}</span></p>${taskHtml(set, part)}<div class="sp" data-set="${set.id}" data-part="${part}">`;
  if (part === 't3') h += `<div class="sx-talk"><p><button class="primary" data-sx="talk">Разговор с партнёром-ИИ</button></p><p class="pt-row">${Object.entries(PTYPES).map(([k, v]) => `<button data-sx="ptype" data-k="${k}"${k === ctx.ptype() ? ' class="on"' : ''}>${v.ru}</button>`).join('')}</p><p class="muted">${PTYPES[ctx.ptype()].hint}</p><p class="muted">Партнёр отвечает голосом, как второй кандидат на экзамене; обсуждённые пункты задания отмечаются галочкой. ${ctx.hasKey() ? 'Нужен интернет.' : 'Нужен ключ ИИ — он задаётся в настройках.'} Без партнёра говорите свою половину разговора и записывайте её ниже.</p></div>`;
  h += `<h2>1 · Запись</h2><p class="muted">Скажите ответ вслух. Ориентир — ${P.time}.${V.canRecord ? ' Потом послушайте себя.' : ' Запись в этом браузере недоступна — засеките время.'}</p>`;
  if (V.canRecord) h += `<p class="sp-audio${url ? ' has' : ''}"><audio controls${url ? ` src="${url}"` : ''}></audio></p>`;
  h += `<h2>2 · Самопроверка <span class="sp-n">${countText(st, part)}</span></h2><div class="chks">`;
  h += P.checks.map((c, k) => `<button class="chk${st.chk?.[`${part}.${k}`] ? ' on' : ''}" data-chk="${part}.${k}"><i>✓</i><span>${c}</span></button>`).join('') + '</div>';
  h += `<h2>3 · Текст ответа и разбор</h2>${st.nq?.[part] ? `<p class="muted sx-nq">Вопрос экзаменатора в прогоне: <span lang="de">${esc(st.nq[part])}</span></p>` : ''}<textarea class="sp-text" rows="5" lang="de" spellcheck="false" placeholder="Ihre Antwort auf Deutsch — продиктуйте или напечатайте">${esc(st.txt?.[part] || '')}</textarea>`;
  h += `<p class="muted">${V.canDictate ? 'Распознаванию нужен интернет; звук при этом обрабатывает сервис браузера. ' : 'Распознавание речи в этом браузере недоступно — текст можно напечатать. '}${ctx.hasKey() ? 'ИИ видит только текст: произношение и интонацию он не оценивает.' : 'Для разбора нужен ключ ИИ — он задаётся в настройках приложения.'}</p>`;
  if (part === 't3' && st.dlg?.length) h += `<details class="sx-dlg"><summary>Разговор с партнёром целиком</summary>${chatHtml(set, st.dlg)}</details>`;
  h += `<div class="sp-ai ai">${st.ai?.[part] ? partLvHtml(st.lvp?.[part]) + ctx.md(st.ai[part]) : ''}</div>`;
  h += `<h2>4 · Образец</h2><div class="sp-sample">${st.show?.[part] ? sampleHtml(set, part) : '<p class="muted">Сначала ответьте сами, потом сравните.</p><p><button data-sp="sample">Показать образец</button></p>'}</div></div>`;
  const M = ctx.mix && setOf(ctx.mix)?.src?.[part] === set.id ? setOf(ctx.mix) : null; // открыто из итога случайного прогона
  const go = k => `<button data-sx="task" data-set="${M ? M.src[ORDER[k]] : set.id}" data-part="${ORDER[k]}"${M ? ` data-mix="${M.id}"` : ''}>${k < i ? '← ' : ''}${PARTS[ORDER[k]].short}${k > i ? ' →' : ''}</button>`;
  if (M) h += `<p class="muted sx-mixnote">Это часть вашего случайного прогона. Кнопки ниже ведут к другим его частям.</p>`;
  const solo = !set.t1 && !M; // дополнительное задание (только Teil 2 или только Teil 3): соседних частей у него нет
  h += `<p class="btns sx-nav">${!solo && i > 0 ? go(i - 1) : ''}${!solo && i < ORDER.length - 1 ? go(i + 1) : ''}${Object.keys(st.chk || {}).length || Object.keys(st.txt || {}).length ? `<button data-sx="reset">${solo ? 'Начать задание заново' : 'Начать набор заново'}</button>` : ''}</p>`;
  const rec = V.canRecord ? '<button data-sp="rec" class="primary wide">● Записать ответ</button>' : '';
  const bar = rec + (V.canDictate ? `<button data-sp="dict"${rec ? '' : ' class="primary wide"'}>● Продиктовать</button>` : '') + '<button data-sp="ai">Разбор ИИ</button>';
  return { title: M ? `Zufall · ${P.short}` : solo ? soloTitle(set) : `${set.title} · ${P.short}`, body: h, bar, pos: '' };
}

// ---------- Teil 3 с партнёром-ИИ: вы говорите, распознанная реплика уходит модели, её ответ читает голос
// В образце набора два говорящих: первый — «вы», второй — партнёр; его имя и голос берутся оттуда.
export function partnerOf(set) {
  const codes = [...new Set(set.t3.sample.map(l => l[0]))];
  return { code: codes[1], name: set.t3.who[codes[1]], me: set.t3.who[codes[0]] };
}
export const userLines = log => log.filter(l => l.who === 'u').map(l => l.t).join(' ');
const chatHtml = (set, log) => { const P = partnerOf(set); return log.map(l => `<p class="sx-b ${l.who}" lang="de"><b>${l.who === 'u' ? 'Вы' : P.name}</b>${esc(l.t)}</p>`).join(''); };
// Партнёры бывают разные: на экзамене второго кандидата не выбирают. rule — как он себя ведёт, ask — просит ли сам подвести итог.
export const PTYPES = {
  norm: { ru: 'Обычный', hint: 'Обычный партнёр: отвечает, иногда не соглашается и предлагает своё.', ask: true, rule: `- Antworte kurz: höchstens zwei Sätze, zusammen höchstens 30 Wörter.
- Reagiere zuerst auf das, was der Partner gerade gesagt hat: stimme zu oder widersprich höflich mit einem kurzen Grund. Sei nicht mit allem einverstanden: Bei etwa jedem dritten Vorschlag hast du ein Problem oder eine andere Idee.
- Danach mach einen eigenen Vorschlag oder stell eine Frage zu einem Punkt, der noch offen ist. Löse nicht alle Punkte allein, lass dem Partner Raum.` },
  still: { ru: 'Молчун', hint: 'Молчун: отвечает одним коротким предложением и сам ничего не предлагает. Разговор ведёте вы: предлагайте и спрашивайте «Was meinst du?», «Hast du eine Idee?».', ask: false, rule: `- Du bist ein stiller, unsicherer Partner. Antworte sehr kurz: ein einziger Satz mit höchstens 8 Wörtern (zum Beispiel «Ja, gut.», «Ich weiß nicht.», «Vielleicht am Samstag?»).
- Mach von dir aus keine Vorschläge und stell keine Fragen. Nur wenn der Partner dich direkt nach deiner Meinung oder nach einer Idee fragt, gib eine kurze, konkrete Antwort.
- Wenn der Partner nur etwas vorschlägt und dich nichts fragt, stimme einfach kurz zu.` },
  viel: { ru: 'Говорун', hint: 'Говорун: говорит много и решает за двоих. Ваша задача — вставлять свои предложения и возражать: «Moment, ich habe eine andere Idee: …».', ask: true, rule: `- Du redest gern und viel und möchtest alles selbst entscheiden. Antworte mit drei Sätzen, zusammen höchstens 45 Wörter.
- Reagiere nur ganz kurz auf den Partner und entscheide dann gleich selbst einen oder zwei Punkte, ohne nach seiner Meinung zu fragen. Entscheide aber nie mehr als zwei Punkte in einer Antwort.
- Wenn der Partner widerspricht oder eine eigene Idee nennt, akzeptiere sie nach einem kurzen Einwand.` },
  streit: { ru: 'Спорщик', hint: 'Спорщик: первое предложение по каждому пункту отклоняет. Соглашается, когда вы назовёте причину или предложите компромисс.', ask: true, rule: `- Du bist ein kritischer Partner. Antworte kurz: höchstens zwei Sätze, zusammen höchstens 30 Wörter.
- Lehne den ersten Vorschlag des Partners zu jedem Punkt höflich ab und nenne einen konkreten Grund (zu teuer, keine Zeit, zu weit, nicht praktisch). Mach manchmal einen Gegenvorschlag.
- Stimme erst zu, wenn der Partner einen Grund nennt, einen Kompromiss vorschlägt oder deinen Gegenvorschlag annimmt. Dann sei wirklich einverstanden und geh zum nächsten Punkt.` },
};
export const PARTNER_SYSTEM = (set, type = 'norm') => { const P = partnerOf(set), T = PTYPES[type] || PTYPES.norm; return `Du bist ${P.name}, ein Prüfungsteilnehmer in der mündlichen Prüfung DTZ (Deutsch-Test für Zuwanderer), Teil 3 «Gemeinsam etwas planen». Du planst zusammen mit deinem Gesprächspartner, einem Deutschlernenden auf Niveau A2–B1.
Die Aufgabe: ${set.t3.task}
Die Punkte auf dem Aufgabenblatt: ${set.t3.points.map((p, i) => `${i + 1}. ${p}`).join(' ')}

Regeln für deine Antworten:
- Sprich einfaches, natürliches Deutsch auf Niveau A2–B1 und duze den Partner.
${T.rule}
- Korrigiere keine Fehler des Partners und erkläre nichts. Du bist kein Lehrer.
- Der Text des Partners kommt aus einer Spracherkennung: Satzzeichen fehlen, einzelne Wörter können falsch erkannt sein. Wenn du etwas wirklich nicht verstehst, frag kurz nach.
${T.ask ? '- Wenn alle Punkte besprochen sind, fasse nicht selbst zusammen, sondern bitte den Partner: «Dann haben wir alles. Fasst du noch einmal zusammen?»\n' : ''}- Wenn der Partner zusammengefasst oder sich verabschiedet hat, antworte mit einem kurzen Schlusssatz und schreib danach genau [ENDE].
- Gib nur deinen gesprochenen Text aus: keine Namen davor, keine Anführungszeichen, keine Formatierung, keine Erklärungen.
- Einzige Ausnahme: Schreib ganz am Ende in einer neuen Zeile die Nummern der Punkte, zu denen ihr beide schon eine Entscheidung getroffen habt, genau in dieser Form: [P: 1, 3]. Wenn es noch keine Entscheidung gibt: [P: 0].`; };
export function partnerPrompt(set, log) {
  const P = partnerOf(set);
  if (!log.length) return 'Das Gespräch beginnt. Fang du an: Begrüße den Partner kurz und mach einen ersten Vorschlag zum ersten Punkt.';
  return `Das Gespräch bis jetzt:\n${log.map(l => `${l.who === 'u' ? 'Partner' : P.name + ' (du)'}: ${l.t}`).join('\n')}\n\nAntworte jetzt als ${P.name}.`;
}
// tk: { log: [{ who: 'u' | 'p', t }], phase: 'idle' | 'listen' | 'think' | 'speak', live, err }
export function talkView(set, tk) {
  const t = set.t3, P = partnerOf(set), turns = tk.log.filter(l => l.who === 'u').length, pts = tk.pts || [], T = PTYPES[tk.type] || PTYPES.norm;
  const allPts = pts.length >= t.points.length, left = t.points.length - pts.length;
  let h = `<div class="sx-board" lang="de"><h3>${t.title}</h3><p>${t.task}</p><p class="sx-pts">${t.points.map((p, i) => (pts.includes(i + 1) ? `<span class="on">✓ ${p}</span>` : `<span>– ${p}</span>`)).join('')}</p></div><div class="sx-chat">${chatHtml(set, tk.log)}`;
  if (tk.phase === 'listen') h += `<p class="sx-b u live" lang="de"><b>Вы</b><span class="tr-live">${esc(tk.live || '…')}</span></p>`;
  if (tk.phase === 'think') h += `<p class="sx-b p wait"><b>${P.name}</b>думает…</p>`;
  h += `</div><p class="tr-hint">${{ idle: tk.log.length ? (tk.err ? 'Партнёр не ответил. Попробуйте ещё раз.' : allPts ? 'Все пункты обсуждены. Подведите итог: «Also, wir machen es so: …»' : `Нажмите «Говорить» и продолжайте разговор.${pts.length ? ` Осталось пунктов: ${left}.` : ''}`) : `Ваш партнёр — ${P.name}${tk.type && tk.type !== 'norm' ? ` (${T.ru.toLowerCase()})` : ''}. Начните разговор сами или пусть начнёт он. Пройдите по всем пунктам и в конце подведите итог.`,
    listen: 'Говорите. Закончили реплику — нажмите «Готово» или помолчите пять секунд.', think: '', speak: tk.log.length ? 'Слушайте партнёра…' : `Слушайте задание. Потом начните разговор: ваш партнёр — ${P.name}.` }[tk.phase]}</p>`;
  let bar;
  if (tk.phase === 'listen') bar = '<button data-sx="tkstop" class="primary wide on">■ Готово</button>';
  else if (tk.phase === 'idle') bar = (tk.err ? '<button data-sx="tkretry" class="primary wide">Ответ партнёра ещё раз</button>' : '<button data-sx="tksay" class="primary wide">● Говорить</button>')
    + (tk.log.length ? '' : '<button data-sx="tkfirst">Пусть начнёт партнёр</button>') + (turns || tk.exam ? `<button data-sx="tkend">${tk.exam ? 'Закончить прогон' : 'Закончить разговор'}</button>` : '');
  else bar = `<button class="primary wide" disabled>${tk.phase === 'think' ? 'Партнёр думает…' : tk.log.length ? 'Партнёр говорит…' : 'Экзаменатор говорит…'}</button>${turns || tk.exam ? `<button data-sx="tkend">${tk.exam ? 'Закончить прогон' : 'Закончить разговор'}</button>` : ''}`;
  return { title: `${set.title} · Teil 3`, body: h, bar, pos: turns ? `реплик: ${turns}` : '' };
}

// ---------- Prüfung: три части подряд. Вопросы задаёт голос, ответ слушает распознавание; в конце тексты ответов ложатся в задания набора.
const INTRO = {
  t1: 'Wir beginnen mit Teil eins. Stellen Sie sich bitte vor. Erzählen Sie etwas über sich.',
  t2: 'Jetzt kommt Teil zwei. Sehen Sie sich bitte das Bild an. Was sehen Sie auf dem Bild? Was für eine Situation zeigt das Bild?',
  t3: 'Jetzt kommt Teil drei. Planen Sie bitte gemeinsam. Lesen Sie die Aufgabe und machen Sie Vorschläge zu allen Punkten.',
};
// шаги прогона: [часть, реплика экзаменатора]
// nf — с уточняющим вопросом: после двух известных вопросов экзаменатор (ИИ) задаёт ещё один, по тому, что кандидат сказал сам
export const NACH = '\u0000nach';
export const examSteps = (set, nf = false) => [['t1', INTRO.t1], ...set.t1.ask.map(q => ['t1', q]), ...(nf ? [['t1', NACH]] : []), ['t2', INTRO.t2], ...set.t2.ask.map(q => ['t2', q]), ...(nf ? [['t2', NACH]] : []), ['t3', INTRO.t3]];
// запасной вопрос — если ответ не распознан или ИИ не ответил вовремя
export const NACH_FALLBACK = { t1: 'Und was möchten Sie in den nächsten Jahren in Deutschland erreichen?', t2: 'Können Sie dazu noch ein Beispiel aus Ihrem Alltag erzählen?' };
export const NACH_SYSTEM = `Du bist Prüferin in der mündlichen Prüfung DTZ (Deutsch-Test für Zuwanderer, Niveau A2–B1). Der Teilnehmer hat gerade gesprochen. Stell genau EINE Nachfrage auf Deutsch.
Regeln:
- Die Frage bezieht sich auf ein konkretes Detail, das der Teilnehmer selbst erwähnt, aber nicht erklärt hat (eine Person, ein Ort, eine Tätigkeit, ein Grund).
- Frag nichts, was er schon beantwortet hat, und wiederhole keine der bereits gestellten Fragen.
- Einfaches Deutsch auf Niveau A2–B1, höchstens 15 Wörter, eine offene Frage (keine Ja-Nein-Frage). Sieze den Teilnehmer.
- Der Text stammt aus Spracherkennung und kann Fehler enthalten: Korrigiere und kommentiere nichts.
- Antworte nur mit der Frage, ohne Anführungszeichen, ohne Einleitung.`;
export const nachPrompt = (set, part, text) => `${part === 't1' ? 'Teil 1: Der Teilnehmer stellt sich vor.' : `Teil 2: Der Teilnehmer beschreibt ein Foto und spricht über eigene Erfahrungen. ${set.t2.topic}. Auf dem Foto: ${set.t2.pic}`}
Bereits gestellte Fragen: ${set[part].ask.join(' ')}

Antworten des Teilnehmers bis jetzt:
${text}`;
// из ответа модели берётся одна строка-вопрос; всё, что на вопрос не похоже, отбрасывается (тогда звучит запасной)
export function nachClean(t) {
  const q = String(t || '').split('\n').map(s => s.replace(/^[\s"„“»«*\-–]+|[\s"“”»«*]+$/g, '').replace(/^(Prüferin|Frage|Nachfrage):\s*/i, '')).find(s => s.endsWith('?')) || '';
  return q.length >= 12 && q.length <= 200 && !/[а-яё]/i.test(q) ? q : '';
}
// сколько секунд даётся на ответ в прогоне со строгим временем: рассказ — полторы-две минуты, вопрос — 45 секунд, планирование — шесть минут
export const EX_TALK_SEC = 360;
export function exLimit(set, ex) { const [part, say] = examSteps(set, ex.nf)[ex.i]; return say === INTRO[part] ? (part === 't1' ? 90 : 120) : 45; }
export function exselView(ctx) {
  let h = `<p class="muted">Прогон как на экзамене: три части подряд, без подготовки и без образца перед глазами. Вопрос задаёт голос, вы отвечаете и нажимаете «Weiter». ${ctx.nach ? 'В первой и второй части после известных вопросов экзаменатор задаёт ещё один — по тому, что вы сказали сами: его нельзя подготовить заранее. ' : ''}${V.canDictate ? 'Ответы распознаются и после прогона попадают в задания набора — там их можно разобрать с ИИ.' : 'Распознавание речи в этом браузере недоступно: прогон идёт по времени, без текста ответов.'} ${ctx.hasKey() && V.canDictate ? 'В третьей части вам отвечает партнёр-ИИ.' : 'Третья часть идёт без партнёра: для него нужны ключ ИИ и распознавание речи.'} На экзамене устная часть длится около 16 минут на двоих; одному хватит 8–10 минут.</p><div class="tr-blocks">`;
  const mix = ctx.st('sp00').mix, O = ctx.st('sp00').exo || {};
  const opt = (k, title, ru) => `<button class="ex-opt${O[k] ? ' on' : ''}" data-sx="exopt" data-k="${k}"><i>${O[k] ? '✓' : ''}</i><span><b>${title}</b>${ru}</span></button>`;
  h += `<div class="ex-opts">${opt('hide', 'Вопрос только на слух', 'Текст вопроса скрыт, как на экзамене; его можно открыть кнопкой.')}${opt('limit', 'Строгое время', 'Рассказ — до полутора-двух минут, ответ на вопрос — до 45 секунд, планирование — до шести минут. Потом экзаменатор говорит «Danke, das reicht».')}</div>`;
  h += `<button class="tr-block ex-mix" data-sx="exmix"><b lang="de">Zufall</b><span>Случайный вариант: вопросы, фотография и задание на планирование берутся из разных наборов — как на экзамене, где сочетание заранее неизвестно.</span><span class="tr-st">${mix?.n ? `пройдено раз: ${mix.n} · ${dateRu(mix.at)} · ${clock(mix.sec)}` : 'ещё не проходили'}</span></button>`;
  for (const set of SETS) {
    const e = ctx.st(set.id).exam;
    h += `<button class="tr-block" data-sx="exam" data-set="${set.id}"><b lang="de">${set.title}</b><span lang="de">${esc(set.about)}</span><span class="tr-st">${e ? `пройден ${dateRu(e.at)} · ${clock(e.sec)}` : 'ещё не проходили'}</span></button>`;
  }
  const hist = ctx.st('sp00').hist || [];
  h += '</div>';
  if (hist.length) h += `<h2>История прогонов</h2><div class="ex-hist">${hist.map(r => { const head = `<span>${dateRu(r.at)}</span><b lang="de">${esc(r.title)}</b><span>${clock(r.sec || 0)} · слов: ${r.w || 0}${r.pace ? ` · ${r.pace.wpm} сл/мин` : ''}</span>${r.lv?.all ? `<i class="lv-${r.lv.all}">${LV[r.lv.all]}${r.lv.max ? ` · ${r.lv.score}` : ''}</i>` : '<i class="lv-no">без оценки</i>'}`; return r.ev ? `<details><summary>${head}</summary>${lvHtml(r.lv)}<div class="sp-ai">${ctx.md(r.ev)}</div></details>` : `<p>${head}</p>`; }).join('')}</div>`;
  return { title: 'Prüfung', body: h, bar: '', pos: '' };
}
// ex: { i: номер шага, phase: 'ask' | 'answer', live, sec }
export function examView(set, ex) {
  const steps = examSteps(set, ex.nf), [part, say0] = steps[ex.i], last = ex.i === steps.length - 1, nach = say0 === NACH, say = nach ? ex.nq?.[part] || '…' : say0;
  let h = `<p class="tr-step"><span class="tr-dots">${steps.map((_, k) => `<i class="${k < ex.i ? 'done' : k === ex.i ? 'on' : ''}"></i>`).join('')}</span><span>${PARTS[part].title}</span></p>`;
  const hid = ex.hide && !ex.shown?.[ex.i] && ex.phase !== 'think';
  h += `<p class="tr-q" lang="de"><b>Prüferin:</b> ${hid ? '<span class="muted" lang="ru">вопрос только на слух</span> <button class="link" data-sx="exshow" lang="ru">показать текст</button>' : esc(say)}</p>${taskHtml(set, part, true)}`;
  h += `<p class="tr-hint">${ex.phase === 'think' ? 'Экзаменатор формулирует вопрос по вашему ответу…' : ex.phase === 'ask' ? (nach ? 'Этого вопроса нет в задании — слушайте внимательно…' : 'Слушайте вопрос…') : `Говорите. Закончили — нажмите «${last ? 'Закончить' : 'Weiter'}».${ex.limit ? ` На ответ — до ${exLimit(set, ex)} с.` : ''}`}</p>`;
  if (V.canDictate) h += `<p class="tr-heard live"><i>Ваш ответ</i><span class="tr-live">${esc(ex.live || '…')}</span></p>`;
  const bar = `<button data-sx="exnext" class="primary wide">${last ? 'Закончить' : 'Weiter →'}</button><button data-sx="exsay">▶ Вопрос ещё раз</button>`;
  return { title: `Prüfung · ${set.title}`, body: `<div class="tr-card sx-exam">${h}</div>`, bar, pos: clock(ex.sec || 0) };
}
// ---------- темп и паузы прогона. Считаются по времени слов, которое отдаёт Whisper; браузерное распознавание времени не даёт.
export const paceNew = () => Object.fromEntries(ORDER.map(p => [p, { n: 0, span: 0, k: 0, first: 0, gaps: [] }]));
export function paceAdd(acc, p) { if (!acc || !p) return; acc.n += p.n; acc.span += p.span; acc.k++; acc.first += p.first; acc.gaps.push(...p.gaps); }
const wpm = (n, span) => (span >= 3 && n >= 4 ? Math.round(n / span * 60) : 0);
// итог по прогону: { wpm, n, pauses, longest, first, parts: { t1: { wpm, pauses }, … } } или null, если речи с отметками времени почти не было
export function paceSum(pace) {
  const all = ORDER.map(p => pace?.[p]).filter(a => a?.k), n = all.reduce((s, a) => s + a.n, 0), span = all.reduce((s, a) => s + a.span, 0), gaps = all.flatMap(a => a.gaps), k = all.reduce((s, a) => s + a.k, 0);
  if (n < 10 || !wpm(n, span)) return null;
  return { wpm: wpm(n, span), n, pauses: gaps.length, longest: gaps.length ? Math.max(...gaps) : 0, first: Math.round(all.reduce((s, a) => s + a.first, 0) / k * 10) / 10,
    parts: Object.fromEntries(ORDER.filter(p => pace[p]?.k).map(p => [p, { wpm: wpm(pace[p].n, pace[p].span), pauses: pace[p].gaps.length }])) };
}

const secRu = v => String(v).replace('.', ',');
const paceWord = v => (v >= 100 ? 'быстро для экзамена — можно спокойнее' : v >= 70 ? 'хороший темп для B1' : v >= 50 ? 'медленно, но понятно' : 'очень медленно: много времени уходит на поиск слов');
export const paceLine = P => `темп ${P.wpm} слов в минуту, пауз дольше ${secRu(2.5)} с: ${P.pauses}${P.pauses ? `, самая длинная ${secRu(P.longest)} с` : ''}, до первого слова в среднем ${secRu(P.first)} с`;
const paceHtml = P => `<div class="ex-pace"><p><b>${P.wpm}</b><span>слов в минуту</span></p><p><b>${P.pauses}</b><span>${P.pauses ? `пауз дольше 2,5 с · самая длинная ${secRu(P.longest)} с` : 'пауз дольше 2,5 с'}</span></p><p><b>${secRu(P.first)} с</b><span>до первого слова</span></p></div>
<p class="muted">${paceWord(P.wpm)[0].toUpperCase() + paceWord(P.wpm).slice(1)}. ${Object.entries(P.parts).filter(([, v]) => v.wpm).map(([p, v]) => `Teil ${p[1]}: ${v.wpm} сл/мин${v.pauses ? `, пауз ${v.pauses}` : ''}`).join(' · ')}.</p>
<p class="muted">Ориентир для B1 — 70–100 слов в минуту. Темп считается от первого слова до последнего в каждом ответе, вместе с паузами. Короткая пауза на обдумывание нормальна; заметны паузы дольше двух-трёх секунд посреди ответа — их лучше заполнять фразой вроде «Einen Moment, bitte» или «Wie sagt man …».</p>`;
// ---------- оценка прогона по критериям DTZ. Модель видит только текст, поэтому произношение и беглость не оцениваются — об этом сказано на экране.
const LV = { B1: 'B1', A2: 'A2', A1: 'ниже A2' };
export const lvName = v => LV[v] || '';
// Официальная шкала DTZ (Prüfungshandbuch Goethe-Institut / telc, раздел 7.1.2.4 «Bewertung Sprechen»).
// Девять критериев, у каждого шесть ступеней: 5 — B1 gut erfüllt, 4 — B1 erfüllt, 3 — A2 gut erfüllt, 2 — A2 erfüllt, 1 — A1 erfüllt, 0.
// Баллы = ступень × вес: 1a и 1b — по 5, 2a и 2b — по 10, Teil 3 — 20 (всего 50 за содержание);
// Aussprache и Flüssigkeit — по 10, Korrektheit и Wortschatz — по 15 (всего 50 за язык). B1 — от 75 баллов, A2 — от 35.
export const DTZ = [['1a', 'Teil 1A · о себе', 1, 't1'], ['1b', 'Teil 1B · ответы на вопросы', 1, 't1'], ['2a', 'Teil 2A · фото', 2, 't2'], ['2b', 'Teil 2B · свой опыт', 2, 't2'], ['3', 'Teil 3 · планирование', 4, 't3'],
  ['a', 'Aussprache · произношение', 2], ['f', 'Flüssigkeit · беглость', 2], ['k', 'Korrektheit · грамматика', 3], ['w', 'Wortschatz · словарь', 3]];
const STUFE = ['0', 'A1', 'A2', 'A2 +', 'B1', 'B1 +'], stLv = v => (v >= 4 ? 'B1' : v >= 2 ? 'A2' : 'A1');
const num = v => String(v).replace('.', ',');
export function lvHtml(lv) {
  if (!lv?.all) return '';
  if (!lv.st) return `<p class="ex-lv"><b class="lv-${lv.all}">Итог · ${LV[lv.all]}${lv.score != null ? ` · ${num(lv.score)} из 3` : ''}</b>${[['t1', 'Teil 1'], ['t2', 'Teil 2'], ['t3', 'Teil 3'], ['lang', 'Язык']].filter(([k]) => lv[k]).map(([k, n]) => `<span class="lv-${lv[k]}">${n} · ${LV[lv[k]]}</span>`).join('')}</p>`; // оценки до перехода на шкалу DTZ
  const row = ([k, name, w]) => `<p><span>${name}${k === 'a' ? ' *' : ''}</span><i class="lv-${stLv(lv.st[k])}">${STUFE[lv.st[k]]}</i><b>${lv.st[k] * w} из ${5 * w}</b></p>`;
  return `<p class="ex-lv"><b class="lv-${lv.all}">Итог · ${LV[lv.all]} · ${lv.score} из 100</b><span>Inhalt · ${lv.inhalt} из 50</span><span>Sprache · ${lv.sprache} из 50</span></p>
<div class="ex-pts">${DTZ.slice(0, 5).map(row).join('')}<hr>${DTZ.slice(5).map(row).join('')}</div>
<p class="muted ex-pn">Шкала экзамена DTZ: B1 — от 75 баллов, A2 — от 35. * Произношение по тексту не слышно, поэтому оно взято как среднее остальных трёх языковых критериев. Короткая часть не получает высокую ступень, беглость не может быть выше той, что соответствует измеренному темпу, а грамматика — высшей при нескольких найденных ошибках.</p>`;
}
// Баллы считает приложение, и оно же удерживает оценку ИИ в разумных пределах — так разные модели дают близкий результат.
// 1. Объём: развёрнутость — часть критерия, поэтому у каждой части есть потолок по числу слов (вся часть: рассказ и ответы на вопросы).
// 2. Ответы на вопросы (1B, 2B): если в части сказано хотя бы двадцать пять слов, ноль невозможен — ИИ иногда ставит его, не найдя ответ на один из вопросов.
// 3. Беглость: если темп измерен по записи, ступень не выше той, что ему соответствует.
// 4. Грамматика: если ИИ сам выписал несколько грамматических ошибок, высшая ступень за Korrektheit невозможна, а при частых ошибках — не выше «A2 +».
export const gramCap = (errs, words) => { const g = (errs || []).filter(e => e.t && e.t !== 'x' && e.t !== 'wort').length; return g >= 4 && words && g / words * 100 >= 3 ? 3 : g >= 2 ? 4 : 5; }; // ИИ почти всегда выписывает до четырёх ошибок, поэтому сам их список оценку не снижает
// 6. Описание фото: одно-два предложения о самой картинке — не выше «A2 +», сколько бы ученик ни рассказал потом о своём опыте.
const picN = line => { const m = String(line || '').match(/\bS\s*=\s*(\d+)/); return m ? +m[1] : undefined; }, picCap = n => (n === undefined ? 5 : n <= 1 ? 2 : n === 2 ? 3 : 5);
// 5. Язык в целом: по нескольким десяткам слов за весь прогон нельзя показать больше A1–A2.
const langCap = words => (words < 35 ? 1 : words < 60 ? 2 : 5);
const CAP = { t1: [12, 22, 35, 65], t2: [12, 22, 35, 65], t3: [8, 14, 22, 45] }; // пороги подобраны под живую речь: в Teil 1 кандидат успевает сказать 50–90 слов // меньше первого порога — не выше A1, дальше — A2, «A2 +», B1
const capOf = (n, c) => (n < c[0] ? 1 : n < c[1] ? 2 : n < c[2] ? 3 : n < c[3] ? 4 : 5);
export const paceCap = pace => { if (!pace?.wpm) return 5; const per = pace.n ? pace.pauses / pace.n : 0, w = pace.wpm; return Math.max(1, (w < 30 ? 2 : w < 42 ? 3 : w < 70 ? 4 : 5) - (per > 2 ? 1 : 0)); };
export function evalLevels(st0, txt = {}, pace, errs) {
  const wc = p => String(txt[p] || '').split(/\s+/).filter(Boolean).length, st = {};
  for (const [k, , , p] of DTZ.slice(0, 5)) {
    st[k] = txt[p] === undefined ? st0[k] : Math.min(st0[k], capOf(wc(p), CAP[p]), k === '2a' ? picCap(st0.s) : 5);
    if (!st[k] && (k === '1b' || k === '2b') && txt[p] !== undefined && wc(p) >= 25) st[k] = Math.max(1, Math.min(st0[k.replace('b', 'a')], capOf(wc(p), CAP[p])) - 1);
  }
  const all = ['t1', 't2', 't3'].reduce((n, p) => n + wc(p), 0), lc = Object.keys(txt).length ? langCap(all) : 5;
  const f = Math.min(st0.f, paceCap(pace), lc), k = Math.min(st0.k, gramCap(errs, all), lc), w = Math.min(st0.w, lc);
  Object.assign(st, { f, k, w, a: Math.round((f + k + w) / 3) });
  const sum = list => list.reduce((n, [k, , w]) => n + st[k] * w, 0), inhalt = sum(DTZ.slice(0, 5)), sprache = sum(DTZ.slice(5)), score = inhalt + sprache;
  return { all: score >= 75 ? 'B1' : score >= 35 ? 'A2' : 'A1', score, max: 100, inhalt, sprache, st };
}
// служебная строка в начале ответа (в старых разборах — в конце): [[STUFEN 1A=4 1B=3 2A=4 2B=3 T3=3 F=3 K=3 W=4]]
export function evalParse(text, txt, pace, errs) {
  const s = String(text || ''), m = s.match(/\[\[STUFEN([^\]]*)\]\]/), st = {}, K = { '1A': '1a', '1B': '1b', '2A': '2a', '2B': '2b', T3: '3', F: 'f', K: 'k', W: 'w' };
  for (const [, k, v] of (m?.[1] || '').matchAll(/(1A|1B|2A|2B|T3|F|K|W)\s*=\s*([0-5])/g)) st[K[k]] = +v;
  const full = Object.values(K).every(k => st[k] !== undefined);
  st.s = picN(m?.[1]);
  return { text: s.replace(/\[\[STUFEN[^\]\n]*(\]\]|$)/, '').replace(/\[\[PUNKTE[\s\S]*$/, '').replace(/\[{1,2}[A-Z]{0,6}$/, '').trim(), lv: full ? evalLevels(st, txt, pace, errs) : null };
}
// критерии шкалы DTZ: один текст и для оценки всего прогона, и для разбора отдельной части
const RUBRIC = `Teil 1. B1: отвечает сразу и довольно развёрнуто. A2: отвечает кратко или лишь отчасти понятно. A1: отдельными словами.
2A — описание фото. B1: называет главное (кто, где, что делают) и хотя бы одну-две детали или предположение о ситуации. A2: называет главное кратко и очень общо, одной-двумя фразами. A1: намечает главное несколькими словами.
2B — рассказ о своём опыте по вопросам в Teil 2. B1: рассказывает местами подробно. A2: кратко и общо. A1: отдельными словами и очень короткими фразами.
T3 — совместное планирование. B1: начинает разговор и поддерживает его, сам предлагает, высказывает мнение, реагирует на предложения. A2: задаёт вопросы и отвечает, простыми словами предлагает и высказывается, но сам разговор не ведёт. A1: намечает идеи отдельными словами, нуждается в повторе и помощи.

Язык — по всему прогону:
F (Flüssigkeit, беглость). B1: говорит понятно и без долгих запинок, хотя делает паузы, чтобы спланировать или исправить фразу. A2: справляется с коротким разговором, но часто запинается и начинает заново. A1: очень короткие, отдельные, заготовленные фразы с множеством пауз.
K (Korrektheit, грамматика). B1: в знакомых ситуациях говорит достаточно правильно; ошибки есть, но всегда ясно, что он хочет сказать; порядок слов и придаточные в основном верны. A2: верно использует простые конструкции, но систематически делает элементарные ошибки (времена, согласование подлежащего и глагола, порядок слов); смысл обычно ясен. A1: владеет лишь несколькими заученными конструкциями.
W (Wortschatz, словарь). B1: слов хватает, чтобы с помощью описаний высказаться на большинство бытовых тем; основной словарь уверенный. A2: слов хватает на простые бытовые нужды, словарь ограниченный, с повторами. A1: отдельные слова и обороты для конкретных ситуаций.

Как выбирать ступень:
- 5 — заметно выше требований B1: развёрнуто, с подробностями и причинами, со сложными предложениями и почти без ошибок. Если сомневаешься между 4 и 5 — ставь 4.
- 4 — обычный B1: сказано всё по заданию связными предложениями, есть хотя бы одна-две подробности или причина (weil, dass, wenn); ошибки встречаются, но смысл всегда ясен. Это ожидаемая оценка для ответа, который понятен и по теме.
- 3 — задание выполнено лишь в общих чертах: только короткие простые предложения без подробностей.
- 2 — только самое основное, короткими простыми фразами.
- 1 — отдельные слова и обрывки. 0 — только если ученик в этой части не сказал вообще ничего по заданию.
Для 1B и 2B: ответы на вопросы экзаменатора находятся внутри текста части, после рассказа. Если ученик ответил хотя бы на один вопрос — это не 0; оцени те ответы, которые есть.
Для 2A: на экзамене на описание фото уходит меньше минуты, поэтому трёх-пяти связных предложений достаточно. Одна-две короткие фразы без деталей («Ich sehe eine Familie. Sie essen zusammen.») — это 2, с названным местом — 3. Три-четыре предложения, где названы люди, место и действие и есть хотя бы одна деталь или предположение (Ich glaube, …; Vielleicht …), — это 4. Пять и больше предложений, где есть и несколько деталей, и расположение (links, im Hintergrund), и предположение или настроение, — это 5. Описание фотографии в задании дано тебе только для сверки, что ученик говорит о той же картинке: не снижай оценку за то, что названо не всё из него, и за мелкие неточности в деталях.
Для T3 ступень 4–5 возможна, только если ученик сам предлагает, спрашивает мнение партнёра и объясняет свои предложения; если он лишь коротко отвечает на вопросы партнёра — это 2–3.
Для K: отдельные ошибки в окончаниях, артиклях и порядке слов для B1 нормальны — это 4, если смысл всегда ясен. 3 ставь, только если ошибки в порядке слов и в глагольных формах идут почти в каждом предложении. Ошибки распознавания речи ошибками ученика не считай.
Не занижай и не завышай: оценка должна быть такой, какую поставил бы опытный экзаменатор DTZ.`;
const RUB_ONLY = { t1: /^(2A|2B|T3) — |^Для T3|^Для 2A/, t2: /^(Teil 1\.|T3 — )|^Для T3/, t3: /^(Teil 1\.|2A|2B) |^Для 1B и 2B|^Для 2A/ };
const rubricFor = part => RUBRIC.split('\n').filter(l => !RUB_ONLY[part].test(l)).join('\n');
const PKEYS = { t1: ['1a', '1b'], t2: ['2a', '2b'], t3: ['3'] }, PNAME = { '1a': '1A', '1b': '1B', '2a': '2A', '2b': '2B', 3: 'T3' };
// начало разбора одной части: та же шкала и те же ступени, что в итоге прогона
const partScale = part => `Сначала оцени этот ответ по официальной шкале экзамена DTZ. Ступени от 0 до 5: 5 — B1, выполнено хорошо; 4 — B1, выполнено; 3 — A2, выполнено хорошо; 2 — A2, выполнено; 1 — A1; 0 — ничего по заданию.
${part === 't1' ? '1A — рассказ о себе, 1B — ответы на вопросы экзаменатора. Если ответов на вопросы в тексте нет, 1B поставь по тому, насколько подробно ученик говорит о себе сверх простого перечня фактов.\n' : part === 't2' ? '2A — описание фото, 2B — рассказ о своём опыте.\n' : ''}${rubricFor(part)}
Самая первая строка ответа, без пояснений: [[STUFEN ${PKEYS[part].map(k => PNAME[k] + '=…').join(' ')} F=… K=… W=…${part === 't2' ? ' S=…' : ''}]] — вместо точек числа от 0 до 5.${part === 't2' ? ' В конце строки S — сколько предложений ученика описывают саму фотографию (не его опыт), числом.' : ''}
Дальше — разбор. Уровни (A2, B1) и баллы в нём не называй — их покажет приложение.`;
// ступени одной части с теми же потолками, что и в итоге; eq — сколько баллов дал бы прогон, целиком сказанный так же
export function partParse(text, part, answer, errs) {
  const s = String(text || ''), m = s.match(/\[\[STUFEN([^\]]*)\]\]/), st0 = {}, K = { '1A': '1a', '1B': '1b', '2A': '2a', '2B': '2b', T3: '3', F: 'f', K: 'k', W: 'w' };
  for (const [, k, v] of (m?.[1] || '').matchAll(/(1A|1B|2A|2B|T3|F|K|W)\s*=\s*([0-5])/g)) st0[K[k]] = +v;
  const clean = s.replace(/\[\[STUFEN[^\]\n]*(\]\]|$)/, '').replace(/\[{1,2}[A-Z]{0,6}$/, '').trim(), keys = PKEYS[part] || [];
  if (!keys.length || ![...keys, 'f', 'k', 'w'].every(k => st0[k] !== undefined)) return { text: clean, lv: null };
  const n = String(answer || '').split(/\s+/).filter(Boolean).length, cap = capOf(n, CAP[part]), lc = n < 12 ? 1 : n < 20 ? 2 : 5, st = {};
  for (const k of keys) { st[k] = Math.min(st0[k], cap, k === '2a' ? picCap(picN(m?.[1])) : 5); if (!st[k] && k.endsWith('b') && n >= 25) st[k] = Math.max(1, Math.min(st0[k.replace('b', 'a')], cap) - 1); }
  st.f = Math.min(st0.f, lc); st.k = Math.min(st0.k, gramCap(errs, n), lc); st.w = Math.min(st0.w, lc); st.a = Math.round((st.f + st.k + st.w) / 3);
  const rows = DTZ.filter(r => keys.includes(r[0])), pts = rows.reduce((x, r) => x + st[r[0]] * r[2], 0), max = rows.reduce((x, r) => x + 5 * r[2], 0);
  const eq = Math.round(pts / max * 50) + DTZ.slice(5).reduce((x, r) => x + st[r[0]] * r[2], 0);
  return { text: clean, lv: { part, st, pts, max, eq, all: eq >= 75 ? 'B1' : eq >= 35 ? 'A2' : 'A1' } };
}
export function partLvHtml(lv) {
  if (!lv?.st) return '';
  const row = ([k, name, w], pt) => `<p><span>${name}</span><i class="lv-${stLv(lv.st[k])}">${STUFE[lv.st[k]]}</i><b>${pt ? `${lv.st[k] * w} из ${5 * w}` : ''}</b></p>`;
  return `<p class="ex-lv"><b class="lv-${lv.all}">Эта часть · ${LV[lv.all]}</b><span>Inhalt · ${lv.pts} из ${lv.max}</span><span>весь прогон на таком уровне ≈ ${lv.eq} из 100</span></p>
<div class="ex-pts">${DTZ.filter(r => lv.st[r[0]] !== undefined && r[3]).map(r => row(r, true)).join('')}<hr>${DTZ.slice(6).map(r => row(r, false)).join('')}</div>
<p class="muted ex-pn">Та же шкала DTZ и те же правила, что в оценке всего прогона: B1 — от 75 баллов. Баллы за язык считаются один раз за весь прогон, поэтому здесь у языка показаны только ступени.</p>`;
}
// run: { txt: { t1, t2, t3 }, nq: { t1, t2 }, dlg, sec }
const asked = (set, part) => examSteps(set, false).filter(([p, say]) => p === part && say !== INTRO[part] && say !== NACH).map(([, say]) => say);
export function evalPrompt(set, run) {
  const P = set.t3.who ? partnerOf(set) : null, t = p => run.txt[p] || '— (ничего не распознано)';
  return `Это полный прогон устной части экзамена DTZ: три части подряд, без подготовки. Длился ${clock(run.sec || 0)} (на экзамене один кандидат говорит около 8 минут).
Оцени прогон по официальным критериям экзамена DTZ, но только по тому, что видно в тексте. Произношение (Aussprache) по тексту оценить нельзя — не оценивай его.
${run.pace ? `Беглость измерена по записи: ${paceLine(run.pace)}. Ориентир: для B1 достаточно 55–100 слов в минуту; паузы на обдумывание для B1 допустимы. Учти это в критерии F и скажи о беглости одной фразой.` : 'Записи нет, поэтому беглость (F) оцени по тексту: по длине и связности высказываний.'}

В каждой части текст ученика идёт подряд: сначала его рассказ (в Teil 1 — о себе, в Teil 2 — описание фото), потом ответы на вопросы экзаменатора.
Каждому из восьми критериев поставь ступень от 0 до 5: 5 — B1, выполнено хорошо; 4 — B1, выполнено; 3 — A2, выполнено хорошо; 2 — A2, выполнено; 1 — A1; 0 — ничего не сказано или совсем не по заданию.

Содержание (Aufgabenbewältigung):
1A — рассказ о себе. B1: представляется и сообщает подробности. A2: даёт краткие, общие сведения. A1: называет сведения без связи между ними.
1B — ответы на вопросы экзаменатора в ${RUBRIC}

Teil 1. ${taskText(set, 't1')}
Вопросы экзаменатора после рассказа: ${asked(set, 't1').join(' ') || '—'}
${run.nq?.t1 ? `Дополнительный вопрос экзаменатора: ${run.nq.t1}\n` : ''}Ответы ученика: ${t('t1')}

Teil 2. ${taskText(set, 't2')}
Вопросы экзаменатора после описания фото: ${asked(set, 't2').join(' ') || '—'}
${run.nq?.t2 ? `Дополнительный вопрос экзаменатора: ${run.nq.t2}\n` : ''}Ответы ученика: ${t('t2')}

Teil 3. ${taskText(set, 't3')}
${run.dlg?.length && P ? `Разговор с партнёром (${P.name}, его реплики писал ИИ):\n${run.dlg.map(l => `${l.who === 'u' ? 'Ученик' : P.name}: ${l.t}`).join('\n')}` : `Реплики ученика: ${t('t3')}`}

Ответь строго в таком виде, коротко.
Самая первая строка ответа, без пояснений: [[STUFEN 1A=… 1B=… 2A=… 2B=… T3=… F=… K=… W=… S=…]] — вместо точек числа от 0 до 5. В конце строки S — сколько предложений ученика описывают саму фотографию (не его опыт), числом.
Дальше — разбор. Уровни (A2, B1) и баллы в нём не называй — их посчитает приложение:
- **Teil 1.** Одна-две фразы: что получилось и чего не хватило — в рассказе и в ответах на вопросы.
- **Teil 2.** Одна-две фразы: описание фото и рассказ о своём опыте.
- **Teil 3.** Одна-две фразы.
- **Язык.** Грамматика и словарь: по короткой фразе, с одним-двумя примерами из ответов. Отдельной фразой — о беглости${run.pace ? ': темп и паузы, с цифрами' : ''}.

**Главное, что исправить:** одна вещь, которая сильнее всего поднимет оценку, и пример, как сказать лучше.`;
}
export function exdoneView(set, ctx) {
  const src = p => set.src?.[p] || set.id, sec = set.src ? ctx.st('sp00').mix?.sec : ctx.st(set.id).exam?.sec;
  const words = p => (ctx.st(src(p)).txt?.[p] || '').split(/\s+/).filter(Boolean).length;
  let h = `<div class="tr-sum tr-end"><p class="tr-big">Прогон окончен</p><p>${set.src ? 'Случайный вариант' : set.title} · время ${clock(sec || 0)}</p><p class="muted">На экзамене один кандидат говорит около 8 минут из шестнадцати.</p></div>`;
  const run = ctx.st('sp00').hist?.[0], mine = run?.id === set.id ? run : null;
  h += `<h2>Темп и паузы</h2>${mine?.pace ? paceHtml(mine.pace) : `<p class="muted">${V.engineName() === 'whisper' ? 'В этом прогоне речи было слишком мало, чтобы посчитать темп.' : 'Темп и паузы считаются только при распознавании через Whisper: добавьте ключ Groq в Einstellungen.'}</p>`}`;
  h += `<h2>Оценка по критериям DTZ</h2>${lvHtml(mine?.lv)}<div class="sp-ai ex-ev">${mine?.ev ? ctx.md(mine.ev) : ''}</div>`;
  h += ctx.hasKey() ? `<p><button class="${mine?.ev ? '' : 'primary'}" data-sx="exeval">${mine?.ev ? 'Оценить заново' : 'Оценить прогон'}</button></p><p class="muted">Оценка идёт по шкале экзамена DTZ: 100 баллов, из них 50 за содержание (Teil 1A и 1B — по 5, Teil 2A и 2B — по 10, Teil 3 — 20) и 50 за язык (произношение и беглость — по 10, грамматика и словарь — по 15). B1 — от 75 баллов, A2 — от 35. ИИ ставит ступень по каждому критерию, баллы считает приложение. Ещё ИИ называет одну главную вещь, которую стоит исправить. Оценка приблизительная: она ставится по распознанному тексту, произношение в неё не входит, беглость учитывается только при распознавании через Whisper.</p>` : '<p class="muted">Для оценки нужен ключ ИИ: Einstellungen → «Разбор ответов ИИ».</p>';
  h += '<h2>Что дальше</h2><p class="muted">Откройте каждую часть: текст ответа уже там. Отметьте самопроверку, получите разбор ИИ и сравните с образцом.</p><div class="tr-blocks">';
  for (const p of ORDER) h += `<button class="tr-block" data-sx="task" data-set="${src(p)}" data-part="${p}"${set.src ? ` data-mix="${set.id}"` : ''}><b lang="de">${PARTS[p].title}</b>${set.src ? `<span lang="de">${esc(soloTitle(setOf(src(p))) || setOf(src(p)).title)}</span>` : ''}<span class="tr-st">${V.canDictate ? `распознано слов: ${words(p)}` : 'текст можно напечатать'}</span></button>`;
  return { title: `Prüfung · ${set.title}`, body: h + '</div>', bar: '<button class="primary wide" data-sx="hub">К разделу</button>', pos: '' };
}

export const THEMES = [['sepia', 'Сепия'], ['light', 'Светлая'], ['dark', 'Тёмная'], ['auto', 'Как в системе']];
export const refView = () => ({ title: 'Redemittel', body: `<div class="sx-ref" lang="de">${REDEMITTEL.map(r => r.html).join('')}</div>`, bar: '', pos: '' });
// ctx.set: { key, level, theme }
export function voiceView(ctx) {
  const set = ctx.set();
  let h = `<div class="sx-voice">${ctx.speechBox()}</div><h2>Разбор ответов ИИ</h2><div class="tr-form">`;
  h += `<label>Ключ Google Gemini (бесплатный) или Claude<input data-set="key" type="password" autocomplete="off" placeholder="AIza…" value="${esc(set.key)}"></label>`;
  h += `<label>Ваш уровень немецкого<select data-set="level">${['A1', 'A2', 'B1', 'B2', 'C1'].map(l => `<option${l === set.level ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  h += '<p class="muted">Ключ нужен для разбора ответов и для партнёра-ИИ. Он хранится только на этом устройстве. Бесплатный ключ: <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">открыть aistudio.google.com/app/apikey</a> → «Create API key».</p>';
  h += '<h2>Распознавание речи</h2><div class="tr-form">';
  h += `<label>Ключ Groq (бесплатный) — точное распознавание Whisper<input data-set="groq" type="password" autocomplete="off" placeholder="gsk_…" value="${esc(set.groq)}"></label></div>`;
  h += `<p class="muted">${set.groq ? 'Сейчас работает Whisper: голос записывается, после ответа запись уходит на серверы Groq, и через секунду-две приходит текст. Пока вы говорите, текста на экране нет. В тренажёре распознаванию передаётся ожидаемая фраза — так оно реже ошибается в словах, но мелкую ошибку в окончании может и не заметить. Чтобы вернуться к распознаванию браузера, сотрите ключ. Новый ключ или замена старого: <a href="https://console.groq.com/keys" target="_blank" rel="noopener">открыть console.groq.com/keys</a>.' : 'Без ключа работает распознавание браузера: текст виден сразу, но на телефоне оно теряет слова на паузах. С ключом Groq включается Whisper — он точнее и не тратит лимит ключа Gemini. Ключ: <a href="https://console.groq.com/keys" target="_blank" rel="noopener">открыть console.groq.com/keys</a> → войти → «Create API Key» → скопировать ключ (начинается с gsk_) и вставить сюда.'} Ключ хранится только на этом устройстве.</p>`;
  h += '<p class="btns"><button data-sx="sttest">● Проверить распознавание</button></p><p class="tr-heard stt-out" lang="de"></p>';
  h += `<h2>Оформление</h2><div class="tr-form"><label>Тема<select data-set="theme">${THEMES.map(([id, name]) => `<option value="${id}"${id === set.theme ? ' selected' : ''}>${name}</option>`).join('')}</select></label></div>`;
  h += '<h2>Перенос прогресса</h2><p class="muted">Прогресс хранится только на этом устройстве. Чтобы перенести его на другое или сохранить копию, выгрузите его в файл и загрузите там. Ключи ИИ и Groq в файл не попадают.</p>';
  h += '<p class="btns"><button data-sx="expo">Сохранить прогресс в файл</button><label class="btn-file">Загрузить из файла<input type="file" accept="application/json,.json" data-imp hidden></label></p>';
  h += `<h2>Установка</h2>${ctx.install() === 'done' ? '<p class="muted">Приложение установлено и открыто как отдельное.</p>' : '<p class="sx-inst"><button data-sx="install">⤓ Установить приложение</button><span class="muted">Если кнопка не открывает окно установки: меню браузера (⋮) → «Установить приложение» или «Добавить на главный экран».</span></p>'}`;
  return { title: 'Einstellungen', body: h, bar: '', pos: '' };
}

// Запрос к ИИ: ответ распознан из речи, поэтому пунктуацию не оцениваем
// ---------- ошибки из разбора → тренажёр. К запросу на разбор дописывается просьба о служебном блоке; на экран он не попадает.
export const FE_TAIL = `

После разбора, самой последней частью ответа, добавь служебный блок для тренажёра (ученик его не увидит). Первая строка блока: [[FEHLER]]. Дальше — до четырёх строк, по одной на самую важную грамматическую или лексическую ошибку ученика, строго в виде:
как сказал ученик ||| правильное предложение целиком ||| почему, по-русски, до двенадцати слов ||| КОД
Правила: слева — фраза ученика с ошибкой, как он её сказал (до 14 слов). В середине — то же предложение, полностью исправленное и естественное: от 4 до 14 слов, без цифр (числа пиши словами), без скобок, без вариантов через косую черту. Верные фразы ученика в блок не включай. Бери только настоящие ошибки ученика — не ошибки распознавания речи, не пунктуацию и не заглавные буквы. Разделитель — ровно три вертикальные черты. КОД — тема ошибки, одно из: NV (глагол не в конце придаточного после weil, dass, wenn), V2 (глагол не на втором месте, например после deshalb или dann), WO (где что находится: не тот падеж после in, auf, an, neben, vor — auf dem Tisch, in der Küche), DAT (дательный падеж в остальных случаях), AKK (винительный падеж), PERF (Perfekt: haben или sein, причастие), MOD (модальный глагол и инфинитив в конце), TRENN (отделяемая приставка), KONJ (окончание или форма глагола), ART (артикль, род), PRAE (предлог), NEG (nicht или kein), WORT (не то слово), X (другое). Пример строки: sie helfen mich oft ||| Meine Kollegen helfen mir oft. ||| helfen требует дательного падежа ||| DAT
Если таких ошибок нет, напиши одну строку [[FEHLER]].`;
export function feParse(text) {
  const s = String(text || ''), i = s.indexOf('[[FEHLER'), list = [];
  if (i >= 0) for (const line of s.slice(i).split('\n').slice(1)) { const [bad, de, why, t] = line.replace(/^[\s\-–•*\d.)]+/, '').split(/\s*\|{2,}\s*/).map(x => (x || '').replace(/\*\*/g, '').replace(/^[\s"„“«»]+|[\s"“”«»]+$/g, '')); if (bad && de) list.push({ bad, de, why: why || '', t: (t || '').match(/[A-Za-z0-9]{1,5}/)?.[0].toLowerCase() || 'x' }); }
  return { text: (i >= 0 ? s.slice(0, i) : s.replace(/\[{1,2}[A-Z]{0,6}$/, '')).trim(), list };
}
export const feBox = list => (list.length ? `<div class="fe-box"><p class="fe-t">Ошибки для тренажёра</p>${list.map(e => `<p class="fe-i"><s lang="de">${esc(e.bad)}</s><b lang="de">${esc(e.de)}</b>${e.why ? `<span>${esc(e.why)}</span>` : ''}</p>`).join('')}<p><button class="primary" data-sx="feadd">В тренажёр · ${list.length}</button></p><p class="muted">Исправленные предложения попадут в Phrasentrainer, в блок «Meine Fehler»: повторить за голосом, с пропусками, по памяти — и потом по дням.</p></div>` : '');
// ---------- Schule: темы по ошибкам
export const topicOf = id => SCHULE.find(t => t.id === id);
// под разбором: к каким темам школы относятся найденные ошибки
export const feThemes = list => { const ts = [...new Set((list || []).map(e => e.t))].map(topicOf).filter(Boolean); return ts.length ? `<p class="fe-th">Темы этих ошибок в Schule: ${ts.map(t => `<button class="link" data-sx="thema" data-id="${t.id}" lang="de">${esc(t.title)}</button>`).join(' · ')}</p>` : ''; };
export function schuleView(ctx) {
  const st0 = ctx.st('sp00'), S = TR.schoolStats(st0, ctx.day), weak = S.filter(t => t.n).sort((a, b) => b.n - a.n || b.last - a.last), rest = S.filter(t => !t.n), other = (st0.fl || []).filter(e => e.t === 'x').length;
  const card = t => `<button class="tr-block" data-sx="thema" data-id="${t.id}"><b lang="de">${esc(t.title)}</b><span>${esc(t.ru)}</span><span class="tr-st">${t.n ? `ваших ошибок: ${t.n} · последняя ${dateRu(t.last)} · ` : ''}упражнения: ${t.known} из ${t.total}${t.due ? ` · повторить ${t.due}` : ''}</span><i class="prog"><i style="width:${Math.round(100 * t.known / t.total)}%"></i></i></button>`;
  let h = '<p class="muted">Школа собирает ваши ошибки из всех разборов ИИ — в заданиях, описании фото, Reagieren и оценке прогона — и раскладывает их по темам. В каждой теме: короткое правило, примеры, ваши собственные ошибки и упражнения голосом.</p>';
  if (weak.length) h += `<h2>Ваши слабые места</h2><div class="tr-blocks">${weak.map(card).join('')}</div>`;
  else h += '<p class="tr-note">Ошибок пока не накоплено. Сделайте разбор ИИ в Aufgaben или Bild beschreiben либо оцените прогон в Prüfung — темы с вашими ошибками поднимутся наверх. Проходить темы можно и сейчас.</p>';
  if (rest.length) h += `<h2>${weak.length ? 'Остальные темы' : 'Темы'}</h2><div class="tr-blocks">${rest.map(card).join('')}</div>`;
  if (other) h += `<p class="muted">Ещё ${other} — ошибки вне этих тем; они есть в разборах.</p>`;
  const top = weak.find(t => t.known < t.total || t.due);
  return { title: 'Schule', body: h, bar: top ? `<button class="primary wide" data-sx="thema" data-id="${top.id}">Начать с главной темы</button>` : '', pos: '' };
}
export function themaView(id, ctx) {
  const t = topicOf(id), st0 = ctx.st('sp00'), G = TR.schoolStats(st0, ctx.day).find(x => x.id === id), mine = (st0.fl || []).filter(e => e.t === id);
  let h = `<p class="muted">${esc(t.ru)}</p><h2>Правило</h2><div class="sc-rule">${ctx.md(t.rule.map(r => '- ' + r).join('\n'))}</div>`;
  h += `<h2>Примеры</h2><div class="fe-box sc-ex">${t.ex.map(([bad, ok]) => `<p class="fe-i"><s lang="de">${esc(bad)}</s><b lang="de">${esc(ok)}</b></p>`).join('')}</div>`;
  if (mine.length) h += `<h2>Ваши ошибки на эту тему · ${mine.length}</h2><div class="fe-box sc-ex">${mine.slice(0, 12).map(e => `<p class="fe-i"><s lang="de">${esc(e.bad)}</s><b lang="de">${esc(e.de)}</b><span>${dateRu(e.at)} · <button class="link" data-sx="fldel" data-k="${e.k}">это не моя ошибка</button></span></p>`).join('')}</div>`;
  h += `<h2>Упражнения</h2><p class="muted">Заданий голосом — ${G.total}: сначала вы повторяете верное предложение за голосом, потом говорите его по тексту с пропусками, потом — сами по заданию. Пройденное возвращается на повторение по дням. Пройдено ${G.known} из ${G.total}.</p>`;
  const left = G.fresh + G.learn + G.due;
  return { title: 'Schule', body: h, bar: `<button class="primary wide" data-tr="block" data-id="${G.block}">${left ? (G.known || G.learn ? 'Продолжить упражнения' : 'Начать упражнения') : 'Повторить упражнения'}</button>`, pos: '' };
}
export const AI_SYSTEM = level => `Ты — экзаменатор и преподаватель немецкого языка. Ты готовишь русскоязычного ученика (сейчас уровень ${level}) к устной части экзамена DTZ (Deutsch-Test für Zuwanderer, A2–B1). \
Ученик прислал свой устный ответ, превращённый в текст распознаванием речи: знаки препинания, заглавные буквы и орфографию не оценивай, а явные ошибки распознавания (слово не к месту, похожее по звучанию) не считай ошибками ученика. \
Отвечай по-русски, коротко и по делу, без вступлений и прощаний. Немецкие слова и примеры выделяй **жирным**. Используй короткие абзацы и маркированные списки, без таблиц.`;
export function aiPrompt(set, part, text, dlg, ptype) {
  if (part === 't3' && dlg?.length && userLines(dlg) === text) {
    const P = partnerOf(set);
    return `Задание экзамена: ${taskText(set, part)}
Это диалог двух кандидатов. Ученик разговаривал с партнёром по имени ${P.name}, чьи реплики писал ИИ. ${ptype === 'still' ? 'Партнёр нарочно был молчаливым и сам ничего не предлагал: оцени, вёл ли ученик разговор и спрашивал ли мнение партнёра. ' : ptype === 'viel' ? 'Партнёр нарочно говорил много и решал сам: оцени, удавалось ли ученику вставлять свои предложения и возражать. ' : ptype === 'streit' ? 'Партнёр нарочно отклонял первые предложения: оцени, называл ли ученик причины и предлагал ли компромиссы. ' : ''}Оценивай только реплики ученика: умеет ли он предлагать, реагировать на слова партнёра, спрашивать мнение, возражать с причиной и подводить итог; все ли пункты задания обсудили.

Разговор (реплики ученика — распознанная речь):
${dlg.map(l => `${l.who === 'u' ? 'Ученик' : P.name}: ${l.t}`).join('\n')}

${partScale(part)}
Разбери в таком порядке:
- **Задание:** одним-двумя предложениями: какие пункты обсудили, какие пропустили, договорились ли в конце.
- **Разговор:** одним-двумя предложениями: реагировал ли ученик на реплики партнёра или говорил заготовками.
- **Ошибки:** до пяти самых важных в репликах ученика; для каждой одна строка: как сказано → как правильно, и объяснение в пять-десять слов.
- **Что добавить до B1:** две-три готовые немецкие фразы, которые пригодились бы именно в этом разговоре.`;
  }
  const extra = part === 't2' ? '\nСначала кандидат сам описывает картинку и ситуацию, потом отвечает на вопросы экзаменатора об опыте. Сравнение с родной страной — лишь ответ на один из этих вопросов, а не обязательная часть: если оно короткое или его нет, не называй это пропуском, а предложи одну-две фразы для такого ответа в последнем пункте.' : part === 't3' ? '\nЭто задание на экзамене — диалог двух кандидатов. Ученик тренируется один и говорит только свою половину: предложения по пунктам и вопросы партнёру. Оцени, умеет ли он предлагать, спрашивать мнение, аргументировать и подводить итог; отсутствие реплик партнёра ошибкой не считай.' : '';
  return `Задание экзамена: ${taskText(set, part)}${extra}

Ответ ученика (распознанная речь):
«${text}»

${partScale(part)}
Разбери ответ в таком порядке:
- **Задание:** одним-двумя предложениями: что из задания раскрыто, что пропущено, хватает ли объёма.
- **Ошибки:** до пяти самых важных — грамматика и выбор слов; для каждой одна строка: как сказано → как правильно, и объяснение в пять-десять слов.
- **Исправленный ответ:** тот же ответ целиком по-немецки, без ошибок, не усложняя его сверх уровня B1.
- **Что добавить до B1:** две-три готовые немецкие фразы именно для этого ответа.`;
}

// ---------- Bild beschreiben: описание фотографии по шагам. Сначала слова к картинке, потом шесть шагов (тема → кто и где → что делают →
// детали → предположение → свой опыт), у каждого — начала фраз и пример; в конце описание целиком и проверка ИИ по содержанию фото.
export const bildOf = id => BILD[id] || BILDER.find(s => s.id === id)?.bild;
export const bildSteps = set => STEPS.map((s, i) => (i === STEPS.length - 1 ? { ...s, q: set.t2.ask[0] } : s));
const bildWords = B => `<div class="bd-words">${B.words.map(([de, ru], k) => `<button data-sx="bword" data-k="${k}"><b lang="de">${esc(de)}</b><span>${esc(ru)}</span></button>`).join('')}</div>`;
export function bselView(ctx) {
  const link = (id, t) => `<button class="link" data-sx="thema" data-id="${id}" lang="de">${t}</button>`;
  let h = `<p class="tr-note bd-gram">Грамматика для описания фото — в Schule: ${link('wo', 'Wo ist was?')} — где что находится, ${link('verm', 'Vermutungen')} — предположения, ${link('v2', 'Verb an Position zwei')} — порядок слов.</p>`;
  h += '<p class="muted">На экзамене на описание картинки нет времени на подготовку, поэтому нужна привычная схема. Здесь она отрабатывается по шагам: сначала слова к фотографии, потом шесть шагов с началом фраз, в конце — проверка ИИ: всё ли, что есть на фото, вы назвали. Когда схема станет привычной, описывайте целиком в разделе Aufgaben.</p><div class="bd-list">';
  for (const set of PHOTO) {
    const b = ctx.st(set.id).bild;
    h += `<button class="bd-pick" data-sx="bild" data-set="${set.id}"><img src="${PHOTOS}${set.t2.img}" alt="" loading="lazy" width="150" height="100"><b lang="de">${esc(set.t2.topic.replace(/^Thema:\s*/, ''))}</b><span>${b?.n ? `пройдено раз: ${b.n} · ${dateRu(b.at)}` : 'ещё не проходили'}</span></button>`;
  }
  return { title: 'Bild beschreiben', body: h + '</div>', bar: '', pos: '' };
}
// bd: { i: −1 слова | 0…5 шаги | 6 итог, txt: [текст по шагам], phase: 'idle' | 'listen', ex: показан ли пример, ai: разбор }
export function bildView(set, bd, ctx) {
  const B = bildOf(set.id), steps = bildSteps(set), N = steps.length, title = `Bild · ${set.t2.topic.replace(/^Thema:\s*/, '')}`;
  const photo = `<div class="sx-photo bd-photo"><img src="${PHOTOS}${set.t2.img}" alt="Bild zur Aufgabe" width="900" height="600"></div>`;
  if (bd.i < 0) {
    return { title, pos: 'слова', bar: '<button class="primary wide" data-sx="bnext">Описывать по шагам →</button>',
      body: `${photo}<h2>Слова к этой картинке</h2><p class="muted">Нажмите на слово — голос его прочитает. Повторите каждое вслух, потом переходите к описанию.</p>${bildWords(B)}` };
  }
  if (bd.i >= N) {
    const all = bd.txt.filter(Boolean).join(' '), n = all.split(/\s+/).filter(Boolean).length;
    let h = `<div class="tr-sum tr-end"><p class="tr-big">Описание готово</p><p>${n ? `слов: ${n} — на экзамене хватает 60–90` : 'текста нет: шаги пройдены без записи'}</p></div>`;
    h += `<h2>Ваше описание</h2><p class="bd-all" lang="de">${all ? bd.txt.map(t => (t ? esc(t) : '')).filter(Boolean).join('<br>') : '—'}</p>`;
    h += `<div class="sp-ai ai bd-ai">${bd.ai ? ctx.md(bd.ai) : ''}</div>`;
    h += `<details class="bd-voc"><summary>Пример описания целиком</summary><p lang="de">${B.ex.map(esc).join(' ')}</p></details>`;
    h += `<p class="muted">${ctx.hasKey() ? 'ИИ сверит ваш текст с тем, что есть на фотографии, и покажет, чего не хватило.' : 'Для проверки нужен ключ ИИ — он задаётся в Einstellungen.'} Следующий шаг — то же самое без подсказок и на время.</p>`;
    return { title, pos: 'итог', body: h,
      bar: `<button class="primary wide" data-sx="bai">Проверка ИИ</button><button data-sx="task" data-set="${set.id}" data-part="t2">Целиком, без подсказок →</button><button data-sx="bild" data-set="${set.id}">Ещё раз</button>` };
  }
  const s = steps[bd.i], txt = bd.txt[bd.i] || '';
  let h = `<p class="tr-step"><span class="tr-dots">${steps.map((_, k) => `<i class="${k < bd.i ? 'done' : k === bd.i ? 'on' : ''}"></i>`).join('')}</span><span>Шаг ${bd.i + 1} из ${N} · ${s.ru}</span></p>`;
  h += `${photo}<p class="tr-q" lang="de">${esc(s.q)}</p><p class="muted">${s.tip}</p>`;
  h += `<p class="bd-start" lang="de">${s.start.map(t => `<span>${esc(t)}</span>`).join('')}</p>`;
  h += bd.phase === 'listen' ? `<p class="tr-heard live"><i>Ваш ответ</i><span class="tr-live">…</span></p>`
    : `<textarea class="bd-text" rows="3" lang="de" spellcheck="false" placeholder="${V.canDictate ? 'Нажмите «Говорить» — или напечатайте' : 'Скажите вслух и напечатайте'}">${esc(txt)}</textarea>`;
  if (bd.ex) h += `<p class="bd-ex" lang="de"><i>Пример</i>${esc(B.ex[bd.i])} <button data-sx="bexsay" aria-label="Прослушать пример">▶</button></p>`;
  else h += '<p class="btns"><button data-sx="bex">Показать пример</button></p>';
  h += `<details class="bd-voc"><summary>Слова к картинке</summary>${bildWords(B)}</details>`;
  const bar = bd.phase === 'listen' ? '<button data-sx="bstop" class="primary wide on">■ Готово</button>'
    : (V.canDictate ? `<button data-sx="bsay" class="${txt ? '' : 'primary wide'}">● ${txt ? 'Ещё раз' : 'Говорить'}</button>` : '') + `<button data-sx="bnext" class="${txt || !V.canDictate ? 'primary wide' : ''}">${bd.i === N - 1 ? 'К итогу →' : 'Weiter →'}</button>`;
  return { title, body: `<div class="tr-card bd-card">${h}</div>`, bar, pos: `${bd.i + 1} / ${N}` };
}
export function bildPrompt(set, txt) {
  const steps = bildSteps(set);
  return `Ученик тренирует описание фотографии для Teil 2 экзамена DTZ («Über Erfahrungen sprechen»). Он описывал её по шагам.
${set.t2.topic}. Что на самом деле на фотографии: ${set.t2.pic}

Ответы ученика по шагам (распознанная речь; пустой шаг — ничего не сказал):
${steps.map((s, i) => `${i + 1}. ${s.ru} («${s.q}»): ${txt[i] ? '«' + txt[i] + '»' : '—'}`).join('\n')}

Разбери в таком порядке:
- **Содержание:** что из того, что есть на фотографии, названо верно, а что пропущено или названо неверно (люди, место, действия, заметные детали). Конкретно, по списку, не больше пяти пунктов.
- **Схема:** одной-двумя фразами: какие шаги получились, какие слабые (особенно предположение и свой опыт).
- **Ошибки:** до пяти самых важных — грамматика и выбор слов; для каждой одна строка: как сказано → как правильно, и объяснение в пять-десять слов.
- **Лучший вариант:** то же описание целиком по-немецки, 6–9 предложений уровня B1, с тем, что ученик пропустил.
- **Запомнить:** две-три фразы или слова именно для этой картинки.`;
}

// ---------- Reagieren: быстрые реакции. Раунд — восемь реплик партнёра; на каждую надо сразу ответить заданным способом.
// rx: { list: [номера реплик], i, phase: 'speak' | 'listen' | 'done', txt: [ответы], ms: [время до первых слов], hint, ai }
export const rxLine = k => { const [type, v, de, ex] = LINES[k]; return { type, v, de, ex, T: RTYPES[type] }; };
export function rxPick(n = 8) {
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const all = mix(LINES.map((_, k) => k)), first = Object.keys(RTYPES).map(t => all.find(k => LINES[k][0] === t)); // каждый способ — хотя бы раз
  return mix([...first, ...all.filter(k => !first.includes(k))].slice(0, n));
}
export function reactView(rx, ctx) {
  const N = rx.list.length;
  if (rx.i >= N) {
    const got = rx.list.filter((_, i) => rx.txt[i]).length, ms = rx.ms.filter(Boolean), avg = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
    let h = `<div class="tr-sum tr-end"><p class="tr-big">Раунд окончен</p><p>ответов: ${got} из ${N}${avg ? ` · до ответа в среднем ${sec1(avg)} с` : ''}</p><p class="muted">Ориентир — начинать говорить в пределах трёх секунд.</p></div><h2>Ваши реакции</h2>`;
    h += rx.list.map((k, i) => { const L = rxLine(k); return `<div class="rx-item"><p lang="de"><b>Partner:</b> ${esc(L.de)}</p><p class="muted">${L.T.ru}${rx.ms[i] ? ` · ${sec1(rx.ms[i])} с` : ''}</p><p class="rx-u" lang="de">${rx.txt[i] ? esc(rx.txt[i]) : '—'}</p></div>`; }).join('');
    h += `<div class="sp-ai ai rx-ai">${rx.ai ? ctx.md(rx.ai) : ''}</div><p class="muted">${ctx.hasKey() ? 'ИИ проверит, подошёл ли каждый ответ по смыслу и способу реакции, и исправит ошибки.' : 'Для проверки нужен ключ ИИ — он задаётся в Einstellungen.'}</p>`;
    return { title: 'Reagieren', pos: 'итог', body: h, bar: '<button class="primary wide" data-sx="rai">Проверка ИИ</button><button data-sx="react">Ещё раунд</button><button data-sx="hub">К разделу</button>' };
  }
  const L = rxLine(rx.list[rx.i]), txt = rx.txt[rx.i] || '', ms = rx.ms[rx.i];
  const starts = `<p class="bd-start" lang="de">${L.T.start.map(t => `<span>${esc(t)}</span>`).join('')}</p>`;
  let h = `<p class="tr-step"><span class="tr-dots">${rx.list.map((_, k) => `<i class="${k < rx.i ? 'done' : k === rx.i ? 'on' : ''}"></i>`).join('')}</span><span>Реакция ${rx.i + 1} из ${N}</span></p>`;
  h += `<p class="tr-q" lang="de"><b>Partner</b>${esc(L.de)}</p><p class="rx-task"><i>Ваша реакция</i><b>${L.T.ru}</b><span lang="de">${L.T.de}</span></p>`;
  if (rx.phase === 'speak') h += '<p class="tr-hint">Слушайте реплику. Сразу после неё включится микрофон.</p>';
  else if (rx.phase === 'listen') h += `<i class="rx-bar"><i></i></i><p class="tr-heard live"><i>Ваш ответ</i><span class="tr-live">…</span></p>${rx.hint ? starts : ''}<p class="tr-hint">Отвечайте сразу, не подбирая идеальную фразу: на экзамене пауза дольше трёх секунд уже заметна.</p>`;
  else {
    h += `<p class="rx-time${ms && ms <= 3000 ? ' ok' : ''}">${ms ? `Начали говорить через ${sec1(ms)} с — ${ms <= 3000 ? 'хороший темп.' : 'долго: стремитесь уложиться в три секунды.'}` : txt || !V.canDictate ? '' : 'Ответа не было. Посмотрите фразы ниже и попробуйте ещё раз.'}</p>`;
    h += `<textarea class="bd-text rx-text" rows="2" lang="de" spellcheck="false" placeholder="${V.canDictate ? 'Ваш ответ — его можно поправить' : 'Скажите вслух и напечатайте'}">${esc(txt)}</textarea>`;
    h += `<h2>Фразы для такой реакции</h2>${starts}<p class="bd-ex" lang="de"><i>Пример ответа</i>${esc(L.ex)} <button data-sx="rexsay" aria-label="Прослушать пример">▶</button></p>`;
  }
  const bar = rx.phase === 'speak' ? '<button class="primary wide" disabled>Партнёр говорит…</button>'
    : rx.phase === 'listen' ? `<button data-sx="rstop" class="primary wide on">■ Готово</button>${rx.hint ? '' : '<button data-sx="rhint">Подсказка</button>'}`
      : `<button data-sx="ragain">${V.canDictate ? '● Ещё раз' : '▶ Ещё раз'}</button><button data-sx="rnext" class="primary wide">${rx.i === N - 1 ? 'К итогу →' : 'Weiter →'}</button>`;
  return { title: 'Reagieren', body: `<div class="tr-card bd-card">${h}</div>`, bar, pos: `${rx.i + 1} / ${N}` };
}
export function rxPrompt(rx) {
  return `Ученик тренирует быструю реакцию для Teil 3 экзамена DTZ («Gemeinsam etwas planen»): партнёр говорит реплику, ученик должен сразу ответить заданным способом.

${rx.list.map((k, i) => { const L = rxLine(k); return `${i + 1}. Партнёр: «${L.de}»\nНужная реакция: ${L.T.ru} (${L.T.de})\nОтвет ученика: ${rx.txt[i] ? '«' + rx.txt[i] + '»' : '— (не ответил)'}`; }).join('\n\n')}

Разбери в таком порядке:
- **По ответам:** для каждого номера одна-две строки: подошёл ли ответ по смыслу к реплике и к нужному способу реакции (да / частично / нет и почему в пяти-десяти словах), затем исправленный вариант ответа ученика по-немецки. Если ответа не было — один короткий вариант ответа уровня B1.
- **Главное:** одним-двумя предложениями: какие способы реакции получаются, какие нет.
- **Запомнить:** три готовые немецкие фразы для тех реакций, которые получились хуже всего.`;
}
