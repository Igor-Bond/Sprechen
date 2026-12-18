// Приложение «Sprechen B1» — тренировка устной части DTZ. Самостоятельное: свои модули, своя база данных, своя установка на телефон.
// Разметку экранов дают js/views.js и js/trainer.js, здесь — их показ, микрофон, голос и сохранение.
import * as DB from './js/db.js';
import * as Sp from './js/speak.js';
import * as V from './js/voicein.js';
import * as SPR from './js/views.js';
import * as TR from './js/trainer.js';
import { explain } from './js/llm.js';
import { TEST_LINES, nowText, speechBox } from './js/voice.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clock = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
function toast(msg, ms = 3200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms);
}
// Ответ ИИ приходит в разметке Markdown: абзацы, списки, жирный
function md(s) {
  let out = '', ul = false;
  for (const raw of s.split('\n')) {
    const li = raw.match(/^\s*[-•*]\s+(.*)/), hd = raw.match(/^#{1,4}\s+(.*)/);
    const t = esc(li ? li[1] : hd ? hd[1] : raw).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>').replace(/`(.+?)`/g, '<b>$1</b>');
    if (li) { if (!ul) { out += '<ul>'; ul = true; } out += `<li>${t}</li>`; continue; }
    if (ul) { out += '</ul>'; ul = false; }
    if (hd) out += `<h5>${t}</h5>`; else if (t.trim()) out += `<p>${t}</p>`;
  }
  return out + (ul ? '</ul>' : '');
}

// ---------- настройки и прогресс. Приложение может быть открыто в двух вкладках, поэтому в базу пишется только то, что изменилось здесь:
// запись читается заново, и в ней заменяются изменённые поля.
let S = { key: '', model: '', level: 'A2', rate: 1, theme: 'sepia' };
const setPending = {};
const flushSettings = debounce(async () => {
  const cur = (await DB.get('settings')) || {};
  Object.assign(cur, setPending, { at: Date.now() });
  for (const k of Object.keys(setPending)) delete setPending[k];
  await DB.put(cur, 'settings');
}, 250);
function saveSettings(patch = { rate: S.rate }) { Object.assign(S, patch); Object.assign(setPending, patch); flushSettings(); }

let LES = {}; // прогресс: sp00 — тренажёр фраз, s01…s08 — наборы заданий
const dirty = new Set();
const persist = debounce(async () => {
  const cur = (await DB.get('state')) || {};
  for (const v of dirty) cur[v] = LES[v];
  dirty.clear();
  await DB.put(cur, 'state');
}, 300);
let voicePrefs = {};
const T = {
  get states() { return LES; },
  st: vid => LES[vid] ??= { ans: {}, used: 0 },
  rate: () => S.rate || 1, voices: () => voicePrefs,
  save: vid => { LES[vid].at = Date.now(); dirty.add(vid); persist(); },
};

// Скорость речи и проверка голосов
function voiceAct(act, root) {
  if (act === 'rate-' || act === 'rate+') {
    saveSettings({ rate: +clamp((S.rate || 1) + (act === 'rate+' ? 0.1 : -0.1), 0.6, 1.3).toFixed(1) });
    const out = root.querySelector('.rate'); if (out) out.textContent = S.rate.toFixed(1).replace('.', ',') + '×';
  } else if (act === 'low-' || act === 'low+') {
    // тон мужских реплик хранится вместе с выбором голосов — на устройстве
    const low = +clamp((+voicePrefs.low || Sp.LOW_DEFAULT) + (act === 'low+' ? 0.04 : -0.04), 0.5, 1).toFixed(2);
    voicePrefs = { ...voicePrefs, low }; Sp.setPrefs(voicePrefs); DB.put(voicePrefs, 'voices');
    const out = root.querySelector('.low'); if (out) out.textContent = low.toFixed(2).replace('.', ',');
    Sp.speak(TEST_LINES, { rate: S.rate || 1 });
  } else if (act === 'voice-test') {
    if (Sp.status() === 'none' || Sp.status() === 'off') toast('Немецкого голоса на устройстве нет — как его установить, написано выше', 6000);
    else Sp.speak(TEST_LINES, { rate: S.rate || 1 }).then(ok => { if (!ok && Sp.wasSilent()) toast('Голос не начал говорить: проверьте звук и установлен ли немецкий голос', 7000); });
  }
}
// Какой голос считать женским и какой мужским — выбор пользователя; хранится только на этом устройстве
function voicePick(e) {
  const sel = e.target.closest('select[data-voice]');
  if (!sel) return;
  voicePrefs = { ...voicePrefs, [sel.dataset.voice]: sel.value || undefined };
  Sp.setPrefs(voicePrefs); DB.put(voicePrefs, 'voices');
}

// ---------- Экраны. Середина прокручивается, кнопки стоят в нижней полосе.
// Каждый экран — запись в истории браузера, поэтому кнопка «назад» телефона возвращает на предыдущий экран, а не закрывает приложение.
const recBlobs = new Map(); // записи ответов живут, пока открыта страница приложения
const sxBody = $('#sx-body'), sxBar = $('#sx-bar');
let X = null; // { T, scr, set, part, sess, cur, ui, ex } — scr: hub | home | card | done | me | sets | task | exsel | exam | exdone | voice
// Установка: Chrome сообщает, что приложение можно поставить, — событие сохраняется и запускается по кнопке
let installEvt = null;
const installState = () => (matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'done' : installEvt ? 'ready' : 'manual');
const installRedraw = () => { if (X && (X.scr === 'hub' || X.scr === 'voice')) sxDraw(true); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installRedraw(); });
addEventListener('appinstalled', () => { installEvt = null; toast('Приложение установлено: значок появился на главном экране', 6000); installRedraw(); });
async function install() {
  if (!installEvt) return toast(/iPhone|iPad/.test(navigator.userAgent) ? 'На iPhone: кнопка «Поделиться» → «На экран „Домой“»' : 'Откройте меню браузера (⋮) и выберите «Установить приложение» или «Добавить на главный экран». Если пункта нет, приложение уже установлено', 9000);
  const e = installEvt; installEvt = null;
  e.prompt(); await e.userChoice.catch(() => {});
  installRedraw();
}
let recTick = 0, exTick = 0, spAi = null, tkAi = null, sxPlaying = false;
const sxCtx = () => ({ mix: X.mix || '', install: installState, st: X.T.st, day: TR.today(), md, hasKey: () => !!S.key, ptype: () => trSt().pt || 'norm', blob: (id, part) => recBlobs.get(id + part) || '', speechBox: () => speechBox(X.T), set: () => ({ groq: S.groq || '', key: S.key || '', level: S.level || 'A2', theme: S.theme || 'sepia' }) });
const trEnv = () => ({ canDictate: V.canDictate, st: trSt() });
const trSt = () => X.T.st('sp00');
function trSave() { const st = trSt(); delete st.dr; X.T.save('sp00'); } // st.dr — счёт прежнего тренажёра, он больше не нужен
function sxDraw(keep = false) {
  const st = trSt(), day = TR.today(), c = sxCtx(), set = X.set && SPR.setOf(X.set);
  if (X.scr === 'card') { X.cur = X.sess ? TR.current(X.sess, st, st.me) : null; if (!X.cur) X.scr = X.sess ? 'done' : 'home'; }
  if (X.scr === 'done' && !X.sess) X.scr = 'home';
  if (X.scr === 'recite') { if (!st.own?.on || !TR.sentences(st.own.text).length) X.scr = 'me'; else if (!X.ui?.rc) X.ui = { rc: true, phase: 'idle' }; }
  if (X.scr === 'talk' && !X.tk) X.scr = 'task';
  if (X.scr === 'bild' && (!X.bd || !set)) X.scr = 'bsel';
  if (X.scr === 'react' && !X.rx) X.scr = 'hub';
  if (X.scr === 'thema' && !SPR.topicOf(X.set)) X.scr = 'schule';
  if ((X.scr === 'task' || X.scr === 'exam' || X.scr === 'exdone') && !set || X.scr === 'exam' && !X.ex) X.scr = 'hub';
  const v = ({
    hub: () => SPR.hubView(c), ref: () => SPR.refView(), sets: () => SPR.setsView(c), task: () => SPR.taskView(set, X.part, c), voice: () => SPR.voiceView(c),
    schule: () => SPR.schuleView(c), thema: () => SPR.themaView(X.set, c),
    bsel: () => SPR.bselView(c), bild: () => SPR.bildView(set, X.bd, c), react: () => SPR.reactView(X.rx, c),
    talk: () => SPR.talkView(set, X.tk), exsel: () => SPR.exselView({ ...c, nach: !!(S.key && V.canDictate) }), exam: () => SPR.examView(set, X.ex), exdone: () => SPR.exdoneView(set, c),
    home: () => ({ title: 'Phrasentrainer', ...TR.homeView(st, day, trEnv()) }), card: () => ({ title: 'Phrasentrainer', ...TR.cardView(X.cur, X.ui, X.sess, trEnv()) }),
    done: () => ({ title: 'Phrasentrainer', ...TR.doneView(X.sess, st, day) }), me: () => ({ title: 'Meine Daten', ...TR.meView(st.me, st.own) }), recite: () => ({ title: 'Mein Text', ...TR.reciteView(st.own, X.ui, trEnv()) }),
  })[X.scr]();
  if (X.scr === 'talk' && X.tk.exam && X.ex) Object.assign(v, { title: `Prüfung · ${set.title}`, pos: clock(X.ex.sec || 0) });
  const top = sxBody.scrollTop;
  $('#sx-title').textContent = v.title; sxBody.innerHTML = v.body; sxBar.innerHTML = v.bar; $('#sx-pos').textContent = v.pos;
  sxBar.hidden = !v.bar;
  sxBody.scrollTop = keep ? top : 0;
  $('#v-sprechen').dataset.scr = X.scr;
  $('#sx-back').hidden = X.scr === 'hub';
}
// Уходим с экрана: микрофон и голос замолкают, таймеры останавливаются. Разбор ИИ не прерывается — он допишется в состояние набора.
function sxLeave() {
  V.stopAll(); Sp.stop(); sxPlaying = false;
  clearInterval(recTick); clearInterval(exTick);
  if (X?.rx) X.rx.tok++;
  if (X?.tk) { X.tk.tok++; tkAi?.abort(); if (X.scr === 'talk') { tkSave(X.tk); X.tk = null; } }
}
// mode: push — новый экран в истории, replace — вместо текущего, none — тот же экран (следующая карточка)
function sxGo(scr, p = {}, mode = 'push') {
  sxLeave();
  if (scr !== 'task' && scr !== 'talk') X.mix = ''; // «часть случайного прогона» живёт только на экране задания и в разговоре из него
  Object.assign(X, p, { scr });
  // карточку и прогон из истории не восстановить: «вперёд» вернёт на их список
  const state = { v: 'sprechen', x: { scr: scr === 'card' || scr === 'done' ? 'home' : scr === 'exam' ? 'exsel' : scr === 'bild' ? 'bsel' : scr === 'react' ? 'hub' : scr === 'talk' ? 'task' : scr, set: X.set, part: X.part, mix: X.mix || '' } };
  if (mode === 'push') history.pushState(state, ''); else if (mode === 'replace') history.replaceState(state, '');
  sxDraw();
  if (scr === 'voice' && Sp.status() !== 'ok') Sp.ready().then(() => { if (X.scr === 'voice') sxDraw(true); });
}
// --- тренажёр фраз
// Голос: фразу читает один голос, реплику собеседника — другой. Молчание при автозапуске не считается ошибкой.
function trSpeak(lines, byUser) {
  V.stopAll();
  if (Sp.status() === 'none' || Sp.status() === 'off') { if (byUser) toast('На устройстве нет немецкого голоса. Как его установить — в разделе «Stimme»', 7000); return; }
  Sp.speak(lines, { rate: S.rate || 1 }).then(ok => { if (!ok && byUser && Sp.wasSilent()) toast('Голос не начал говорить: проверьте звук и немецкий голос', 6000); });
}
function trCard(mode = 'none') {
  X.ui = { phase: 'ask' };
  sxGo('card', {}, mode);
  if (X.scr !== 'card') return;
  const { p, step } = X.cur;
  if (step === 'rep') trSpeak([['f1', p.de]]); else if (step === 'talk') trSpeak([['m1', p.q]]);
}
// Пока распознавание не включилось, сказанное пропадает — поэтому экран честно пишет «включаю микрофон», а потом «слушаю»
const MIC_WAIT = 'включаю микрофон…', MIC_SEND = 'распознаю…';
const micOnText = () => (V.engineName() === 'whisper' ? 'записываю — говорите (текст появится после ответа)' : 'слушаю — говорите');
const micState = s => { const o = sxBody.querySelector('.tr-live'); if (o && s === 'send') o.textContent = MIC_SEND; };
// Имена и названия для распознавания: город и профессия из «Моих данных» и слова с заглавной буквы из своего текста
function micHint() {
  const st = trSt(), names = [st.me?.stadt, st.me?.beruf];
  for (const s of TR.sentences(st.own?.text)) names.push(...s.split(/\s+/).slice(1).map(w => w.replace(/[^\p{L}-]/gu, '')).filter(w => /^\p{Lu}\p{Ll}{2,}/u.test(w)));
  return [...new Set(names.filter(Boolean))].join(', ').slice(0, 300);
}
// expect — что человек, скорее всего, скажет (фраза карточки, свой текст): Whisper держится ближе к этим словам
const mic = (expect = '') => ({ onReady: micOn, onState: micState, hint: [micHint(), expect].filter(Boolean).join('. ') });
const micWait = () => { const o = sxBody.querySelector('.tr-live'); if (o && (!o.textContent || o.textContent === '…')) o.textContent = MIC_WAIT; };
const micOn = () => { const o = sxBody.querySelector('.tr-live'); if (o && o.textContent === MIC_WAIT) o.textContent = micOnText(); try { navigator.vibrate?.(40); } catch { /* вибрации нет */ } }; // короткая вибрация: можно говорить
// Микрофон слушает, пока не нажали «Готово», не наступила тишина после слов или фраза не совпала с одной из принятых
function trListen() {
  const p = X.cur.p, prev = X.ui.phase === 'res' ? X.ui.res : null; // prev — это повтор после ошибки: в счёт он не идёт
  let heard = '', alts = [], hit = 0;
  Sp.stop();
  X.ui = { phase: 'listen', live: '', prev };
  sxDraw(true); micWait();
  V.dictate({
    wait: 15000, silence: 5000, ...mic(p.de),
    onText: (t, a) => {
      heard = t; alts = a;
      const out = sxBody.querySelector('.tr-live'); if (out && t) out.textContent = t;
      // Сама запись заканчивается раньше тишины, только когда фраза прозвучала целиком, слово в слово.
      // «Почти совпало» (одно слово ещё не сказано или не распознано) — не повод обрывать: человек, возможно, договаривает.
      clearTimeout(hit); hit = 0;
      const j = TR.judge(p, t, a);
      if (j.ok && j.score === 1) hit = setTimeout(() => { if (V.busy() === 'dict') V.stopAll(); }, 900);
    },
    onEnd: err => {
      clearTimeout(hit);
      if (X.scr !== 'card' || X.cur?.p.key !== p.key || X.ui.phase !== 'listen') return;
      if (err) toast(err.message, 7000);
      const r = TR.judge(p, heard, alts);
      X.ui = { phase: 'res', res: prev ? { ...prev, heard: r.heard || prev.heard, text: r.heard ? r.text : prev.text, marks: r.heard ? r.marks : prev.marks, retry: r.ok } : r };
      sxDraw();
      if (!r.ok && !prev) trSpeak([['f1', p.de]]);
    },
  });
}
// Свой текст поменялся: блоки тренажёра строятся заново, начатый заход по старым фразам бросается
function ownApply() { TR.setOwn(trSt().own); X.sess = null; trSave(); }
const ownLines = () => TR.sentences(trSt().own?.text).map(s => ['f1', s]);
function rcListen() {
  const st = trSt(), text = TR.ownClean(st.own.text);
  let heard = '';
  Sp.stop();
  X.ui = { rc: true, phase: 'listen' };
  sxDraw(); micWait();
  V.dictate({
    wait: 20000, silence: 8000, ...mic(text.slice(0, 600)), // рассказ длинный, в нём бывают паузы на вспомнить
    onText: t => { heard = t; const out = sxBody.querySelector('.tr-live'); if (out && t) { out.textContent = t; sxBody.scrollTop = sxBody.scrollHeight; } },
    onEnd: err => {
      if (X.scr !== 'recite' || X.ui.phase !== 'listen') return;
      if (err) toast(err.message, 7000);
      const r = TR.compare(text, heard), pct = Math.round(r.score * 100);
      if (heard && pct > (st.own.best || 0)) { st.own.best = pct; trSave(); }
      X.ui = { rc: true, phase: 'res', res: { ...r, heard } };
      sxDraw();
    },
  });
}
// «Я сказал верно» в своём тексте: услышанный вариант запоминается за этим предложением (не больше трёх)
function ownLearn() {
  const p = X.cur?.p, heard = X.ui.res?.heard, st = trSt();
  if (p?.block.id === 'fe' && heard) { // своя ошибка: вариант, который вы подтвердили, дальше засчитывается сам
    const e = (st.fe || []).find(x => x.k === p.key.slice(3));
    if (e) { e.alt = [...(e.alt || []).filter(x => x !== heard), heard].slice(-3); TR.setErrs(st.fe); trSave(); }
    return;
  }
  if (!p || p.block.id !== 'mt' || !heard || !st.own) return;
  const list = (st.own.alt ||= {})[p.key.slice(3)] ||= [];
  if (!list.includes(heard)) { list.push(heard); if (list.length > 3) list.shift(); }
  TR.setOwn(st.own); trSave();
}
function trNext(ok) {
  TR.answer(X.sess, trSt(), ok); trSave();
  trCard();
}
function trClick(el) {
  const act = el.dataset.tr, st = trSt(), day = TR.today();
  if (act === 'start' || act === 'block' || act === 'more') {
    const s = TR.startSession(st, day, act === 'block' ? el.dataset.id : act === 'more' ? X.sess.block || undefined : undefined);
    if (!s) return toast('Здесь пока нечего повторять');
    X.sess = s; trCard(act === 'more' ? 'replace' : 'push');
  } else if (act === 'home') history.back();
  else if (act === 'src') {
    const on = el.dataset.v === 'text';
    if (!!st.own?.on === on) return;
    st.own = { text: '', ...(st.own || {}), on }; ownApply(); sxDraw();
  } else if (act === 'recite') { if (!ownLines().length) return toast('Сначала вставьте текст'); sxGo('recite', { ui: { rc: true, phase: 'idle' } }); }
  else if (act === 'rc-say') rcListen();
  else if (act === 'rc-hear') { if (!ownLines().length) return toast('Сначала вставьте текст'); trSpeak(ownLines(), true); }
  else if (act === 'rc-show') { X.ui.show = !X.ui.show; sxDraw(true); }
  else if (act === 'me') sxGo('me');
  else if (act === 'reset') {
    if (!confirm('Стереть расписание и ступени всех фраз? «Мои данные» останутся.')) return;
    delete st.tr; trSave(); sxDraw();
  } else if (act === 'say') trListen();
  else if (act === 'stop') V.stopAll();
  else if (act === 'hear') trSpeak([['f1', X.cur.p.de]], true);
  else if (act === 'skip') {
    const p = X.cur.p;
    X.ui = { phase: 'res', res: { ok: false, heard: '', text: p.de, marks: [], skip: true, ask: !V.canDictate } };
    sxDraw(); trSpeak([['f1', p.de]]);
  } else if (act === 'yes') { if (X.ui.res.ask) trNext(true); else { ownLearn(); Object.assign(X.ui.res, { ok: true, self: true }); sxDraw(true); } }
  else if (act === 'no') trNext(false);
  else if (act === 'fedel') { // ошибка убирается из блока вместе со своим расписанием
    const key = X.cur.p.key;
    st.fe = (st.fe || []).filter(e => e.k !== key.slice(3)); if (st.tr) delete st.tr[key];
    X.sess.queue = X.sess.queue.filter(k => k !== key); X.sess.total = Math.max(X.sess.done, X.sess.total - 1);
    TR.setErrs(st.fe); trSave(); trCard();
  }
  else if (act === 'next') trNext(X.ui.res.ok);
}
// «Мои данные»: поле сохраняется сразу, список фраз под формой обновляется на месте
const trMe = e => {
  const el = e.target.closest?.('[data-me]');
  if (!el || !X || X.scr !== 'me') return;
  const st = trSt(), k = el.dataset.me, me = st.me = { ...TR.PROFILE.def, ...(st.me || {}) };
  me[k] = k === 'hobby' ? +el.value : el.value;
  if (k === 'land') {
    const lang = TR.PROFILE.lands.find(l => l[0] === el.value)?.[5];
    const d = TR.PROFILE.def, auto = [d.weitere, 'ein bisschen Englisch'];
    if (lang) { me.sprache = lang; if (auto.includes(me.weitere)) me.weitere = auto[lang === 'Russisch' ? 1 : 0]; } // «Russisch, außerdem Russisch» не предлагать
    trSave(); return sxDraw(true);
  }
  sxBody.querySelector('.tr-prev').innerHTML = TR.mePreview(me);
  trSave();
};
sxBody.addEventListener('change', trMe);
// свой текст сохраняется по ходу набора; список предложений под ним и кнопка внизу обновляются на месте
sxBody.addEventListener('input', debounce(e => {
  const ta = e.target.closest?.('[data-mytext]');
  if (!ta || !X || X.scr !== 'me') return;
  const st = trSt(), text = TR.ownClean(ta.value);
  if (text === (st.own?.text || '')) return;
  st.own = { ...(st.own || {}), on: true, text, best: 0 }; ownApply();
  sxBody.querySelector('.tr-ownlist').innerHTML = TR.ownPreview(st.own);
  sxBar.innerHTML = TR.meView(st.me, st.own).bar;
}, 500));
sxBody.addEventListener('input', debounce(trMe, 400));

// --- экран задания: запись, диктовка, самопроверка, разбор ИИ, образец
// Подвести блок под верх экрана. scrollIntoView здесь нельзя: он сдвигает и сам экран, и нижние кнопки уезжают за край.
function sxShow(el) { sxBody.scrollTo({ top: sxBody.scrollTop + el.getBoundingClientRect().top - sxBody.getBoundingClientRect().top - 44, behavior: 'smooth' }); }
function spClick(el) {
  const T = X.T, vid = X.set, part = X.part, st = T.st(vid), box = sxBody.querySelector('.sp'), set = SPR.setOf(vid);
  if (el.dataset.chk) {
    const k = el.dataset.chk;
    st.chk ||= {};
    if (st.chk[k]) delete st.chk[k]; else st.chk[k] = true;
    el.classList.toggle('on', !!st.chk[k]);
    box.querySelector('.sp-n').textContent = SPR.countText(st, part);
    return T.save(vid);
  }
  const act = el.dataset.sp;
  if (act === 'sample') {
    (st.show ||= {})[part] = true; T.save(vid);
    box.querySelector('.sp-sample').innerHTML = SPR.sampleHtml(set, part);
  } else if (act === 'play') {
    const now = box.querySelector('.sx-now'), paint = on => { sxPlaying = on; if (el.isConnected) { el.textContent = on ? '■ Остановить' : '▶ Прослушать'; el.classList.toggle('on', on); } if (!on && now) now.textContent = ''; };
    if (sxPlaying) return Sp.stop();
    if (Sp.status() === 'none' || Sp.status() === 'off') return toast('На устройстве нет немецкого голоса. Как его установить — в разделе «Stimme»', 7000);
    V.stopAll(); paint(true);
    Sp.speak(set[part].sample, { rate: S.rate || 1, onLine: code => { if (now) now.textContent = nowText(code); } }).then(ok => { paint(false); if (!ok && Sp.wasSilent()) toast('Голос не начал говорить: проверьте звук и немецкий голос', 6000); });
  } else if (act === 'rec') {
    if (V.busy() === 'rec') return V.stopAll();
    Sp.stop();
    const off = () => { clearInterval(recTick); if (el.isConnected) { el.textContent = '● Записать ответ'; el.classList.remove('on'); } };
    V.record({
      onStop: blob => {
        off();
        if (!blob) return;
        const old = recBlobs.get(vid + part); if (old) URL.revokeObjectURL(old);
        const url = URL.createObjectURL(blob); recBlobs.set(vid + part, url);
        const p = box.querySelector('.sp-audio');
        if (p?.isConnected) { p.querySelector('audio').src = url; p.classList.add('has'); sxShow(p); }
      },
    }).then(() => {
      const t0 = Date.now(), tick = () => { el.textContent = `■ Остановить запись · ${clock(Math.round((Date.now() - t0) / 1000))}`; };
      el.classList.add('on'); tick();
      clearInterval(recTick); recTick = setInterval(tick, 500);
    }).catch(err => { off(); toast(err.message, 6000); });
  } else if (act === 'dict') {
    if (V.busy() === 'dict') return V.stopAll();
    Sp.stop();
    const ta = box.querySelector('.sp-text'), base = ta.value.trim();
    el.textContent = '■ Закончить'; el.classList.add('on');
    sxShow(ta);
    V.dictate({
      hint: micHint(), onState: s => { if (s === 'send' && el.isConnected) el.textContent = 'Распознаю…'; },
      onText: t => { ta.value = (base ? base + ' ' : '') + t; ta.scrollTop = ta.scrollHeight; },
      onEnd: err => {
        if (el.isConnected) { el.textContent = '● Продиктовать'; el.classList.remove('on'); }
        (st.txt ||= {})[part] = ta.value.trim(); T.save(vid);
        if (err) toast(err.message, 7000);
      },
    });
  } else if (act === 'ai') spAnalyse(vid, part, box);
}
// Перенос прогресса: всё, кроме настроек и ключей, уходит в файл и загружается из него
async function exportState() {
  await new Promise(r => setTimeout(r, 400)); // дождаться отложенной записи
  const data = { app: 'sprechen-b1', v: 1, at: new Date().toISOString(), state: LES };
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.href = url; a.download = `sprechen-progress-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Файл с прогрессом сохранён в загрузки', 5000);
}
async function importState(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast('Это не файл прогресса: его не удалось прочитать', 6000); }
  const ok = data?.app === 'sprechen-b1' && data.state && typeof data.state === 'object' && !Array.isArray(data.state) && Object.values(data.state).every(v => v && typeof v === 'object');
  if (!ok) return toast('Это не файл прогресса Sprechen B1', 6000);
  if (!confirm(`Заменить прогресс на этом устройстве прогрессом из файла от ${String(data.at || '').slice(0, 10) || 'неизвестной даты'}? Нынешний прогресс будет стёрт.`)) return;
  dirty.clear(); LES = data.state;
  await DB.put(data.state, 'state');
  location.reload();
}
sxBody.addEventListener('change', e => { const inp = e.target.closest?.('[data-imp]'); if (inp?.files?.[0]) { importState(inp.files[0]); inp.value = ''; } });
// Разбор ИИ пришёл: служебный блок с ошибками убирается из текста, новые ошибки показываются под разбором с кнопкой «В тренажёр»
// найденные ошибки попадают в журнал школы — все, а не только те, что годятся для тренажёра
function feNote(list) { const st0 = trSt(), r = TR.errLog(list, st0.fl); if (r.add.length) { st0.fl = r.log; trSave(); } return SPR.feThemes(list); }
function feShow(out, res, lvOf) {
  const E = SPR.feParse(res), P = lvOf ? lvOf(E) : null; if (P) E.text = P.text;
  const have = new Set((trSt().fe || []).map(e => e.k));
  X.fe = TR.errNew(E.list).filter(e => !have.has(e.k));
  const th = feNote(E.list);
  if (out.isConnected) out.innerHTML = (P ? SPR.partLvHtml(P.lv) : '') + md(E.text) + SPR.feBox(X.fe) + th;
  return P ? P : E.text;
}
function feAdd(el) {
  const st0 = trSt(), add = (X.fe || []).map(e => ({ ...e, at: Date.now() }));
  if (!add.length) return;
  st0.fe = [...add, ...(st0.fe || [])].slice(0, TR.ERR_MAX);
  TR.setErrs(st0.fe); X.sess = null; X.fe = []; trSave();
  const box = el.closest('.fe-box'); if (box) box.innerHTML = `<p class="muted">Добавлено в тренажёр: ${add.length}. Блок «Meine Fehler» в Phrasentrainer.</p>`;
}
async function spAnalyse(vid, part, box) {
  const T = X.T, st = T.st(vid), text = box.querySelector('.sp-text').value.trim(), out = box.querySelector('.sp-ai');
  if (text.split(/\s+/).length < 8) return toast('Сначала продиктуйте или напечатайте ответ — хотя бы пару предложений', 5000);
  if (!S.key) return toast('Для разбора нужен ключ ИИ: Настройки → ИИ-разбор', 6000);
  V.stopAll(); spAi?.abort();
  const ctl = spAi = new AbortController();
  let acc = '';
  out.innerHTML = '<p class="muted">Разбираю ответ…</p>';
  sxShow(out);
  try {
    const res = await explain({
      key: S.key, model: S.model, sys: SPR.AI_SYSTEM(S.level), user: SPR.aiPrompt(SPR.setOf(vid), part, text, st.dlg, st.dlgT) + SPR.FE_TAIL, signal: ctl.signal, fast: true,
      onRestart: () => { acc = ''; },
      onText: d => { acc += d; if (out.isConnected) out.innerHTML = md(SPR.partParse(SPR.feParse(acc).text, part).text); },
    });
    const P = feShow(out, res, E => SPR.partParse(E.text, part, text, E.list));
    (st.ai ||= {})[part] = P.text; (st.lvp ||= {})[part] = P.lv; (st.txt ||= {})[part] = text; T.save(vid);
  } catch (err) {
    if (ctl.signal.aborted) return;
    if (out.isConnected) out.innerHTML = st.ai?.[part] ? SPR.partLvHtml(st.lvp?.[part]) + md(st.ai[part]) : '';
    toast(err.message, 7000);
  }
}
// текст шага в «Bild beschreiben» можно поправить или напечатать руками
sxBody.addEventListener('input', e => { const ta = e.target.closest?.('.bd-text'); if (ta && X?.scr === 'bild' && X.bd) X.bd.txt[X.bd.i] = ta.value.trim(); else if (ta && X?.scr === 'react' && X.rx) X.rx.txt[X.rx.i] = ta.value.trim(); });
// напечатанный ответ сохраняется сам
sxBody.addEventListener('input', debounce(e => {
  const ta = e.target.closest?.('.sp-text');
  if (!ta || !X || X.scr !== 'task') return;
  (X.T.st(X.set).txt ||= {})[X.part] = ta.value.trim(); X.T.save(X.set);
}, 600));

// --- Prüfung: голос задаёт вопрос, после него включается распознавание; «Weiter» переходит к следующему вопросу
const exKeep = ex => { ex.buf = `${ex.buf} ${ex.heard}`.trim(); ex.heard = ''; };
const exSteps = () => SPR.examSteps(SPR.setOf(X.set), X.ex?.nf);
// Уточняющий вопрос: ждём текст ответов этой части (Whisper отдаёт его с задержкой), просим ИИ задать один вопрос по сказанному.
// Нет текста или ИИ молчит дольше восьми секунд — звучит запасной вопрос, прогон не останавливается.
async function exThink() {
  clearTimeout(exLim);
  const ex = X.ex, tok = ++ex.tok, part = exSteps()[ex.i][0], set = SPR.setOf(X.set), live = () => X.ex === ex && X.scr === 'exam' && ex.tok === tok;
  V.stopAll(true); ex.buf = ''; ex.heard = ''; ex.live = ''; ex.phase = 'think';
  sxDraw();
  if (ex.pending.length) await Promise.race([Promise.all(ex.pending), new Promise(r => setTimeout(r, 8000))]);
  if (!live()) return;
  let q = '';
  if (ex.txt[part].split(/\s+/).filter(Boolean).length >= 5) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    try { q = SPR.nachClean(await explain({ key: S.key, model: S.model, sys: SPR.NACH_SYSTEM, user: SPR.nachPrompt(set, part, ex.txt[part]), fast: true, quick: true, onText: () => {}, signal: ctl.signal })); }
    catch { /* запасной вопрос */ }
    clearTimeout(t);
  }
  if (!live()) return;
  ex.nq[part] = q || SPR.NACH_FALLBACK[part]; ex.nqAi[part] = !!q;
  exAsk();
}
function exAsk(fresh = true) {
  const ex = X.ex, [part0, say0] = exSteps()[ex.i];
  if (say0 === SPR.NACH && !ex.nq[part0]) return exThink();
  const tok = ++ex.tok, say = (ex.pre ? ex.pre + ' ' : '') + (say0 === SPR.NACH ? ex.nq[part0] : say0);
  ex.pre = ''; clearTimeout(exLim);
  V.stopAll();
  if (fresh) ex.buf = '';
  ex.heard = ''; ex.phase = 'ask'; ex.live = ex.buf;
  sxDraw(!fresh);
  const listen = () => {
    if (X.ex !== ex || X.scr !== 'exam' || ex.tok !== tok) return;
    ex.phase = 'answer';
    const hint = sxBody.querySelector('.tr-hint'), last = ex.i === exSteps().length - 1;
    if (hint) hint.textContent = `Говорите. Закончили — нажмите «${last ? 'Закончить' : 'Weiter'}».${ex.limit ? ` На ответ — до ${SPR.exLimit(SPR.setOf(X.set), ex)} с.` : ''}`;
    // строгое время: экзаменатор прерывает и идёт дальше
    if (ex.limit) exLim = setTimeout(() => { if (X.ex !== ex || X.scr !== 'exam' || ex.tok !== tok) return; toast('Время на этот ответ вышло', 3000); ex.pre = 'Danke, das reicht.'; exNext(); }, SPR.exLimit(SPR.setOf(X.set), ex) * 1000);
    if (!V.canDictate) return;
    micWait();
    const part = exSteps()[ex.i][0];
    let got = false, late = '', done;
    ex.pending.push(new Promise(r => { done = r; }));
    V.dictate({
      ...mic(),
      onPace: p => { if (X.ex === ex) SPR.paceAdd(ex.pace[part], p); },
      onText: t => {
        if (X.ex !== ex) return;
        if (ex.tok !== tok) { if (!got) late = t; return; } // Whisper: текст пришёл, когда вопрос уже сменился
        got = true; ex.heard = t;
        const out = sxBody.querySelector('.tr-live'); if (out) out.textContent = `${ex.buf} ${t}`.trim() || micOnText();
      },
      onEnd: err => {
        if (late && X.ex === ex) ex.txt[part] = `${ex.txt[part]} ${late}`.trim();
        done();
        if (err && X?.ex === ex) toast(err.message, 7000);
      },
    });
  };
  if (Sp.status() === 'none' || Sp.status() === 'off') listen(); else Sp.speak([['f1', say]], { rate: S.rate || 1 }).then(listen);
}
function exStart(setId) {
  X.ex = { i: 0, tok: 0, phase: 'ask', buf: '', heard: '', sec: 0, t0: Date.now(), txt: { t1: '', t2: '', t3: '' }, pending: [], pace: SPR.paceNew(), hide: !!trSt().exo?.hide, limit: !!trSt().exo?.limit, shown: {}, nf: !!(S.key && V.canDictate), nq: {}, nqAi: {} };
  sxGo('exam', { set: setId });
  const ex = X.ex;
  exClock(ex);
  exAsk();
}
let exLim = 0;
function exNext() {
  clearTimeout(exLim);
  const ex = X.ex, steps = exSteps(), part = steps[ex.i][0];
  V.stopAll(true); Sp.stop(); exKeep(ex); // текст нужен сразу: распознавание отдаёт всё услышанное, не дожидаясь сервера
  ex.txt[part] = `${ex.txt[part]} ${ex.buf}`.trim();
  if (ex.i < steps.length - 1) {
    ex.i++;
    return steps[ex.i][0] === 't3' && S.key && V.canDictate ? exTalk() : exAsk();
  }
  exFinish();
}
// Третья часть прогона с партнёром-ИИ: экзаменатор объявляет задание, дальше идёт тот же разговор, что и в задании Teil 3
function exTalk() {
  const ex = X.ex, set = SPR.setOf(X.set), tk = { log: [], phase: 'speak', tok: 0, live: '', exam: true, type: 'norm', pts: [] };
  ex.tok++; // Whisper: текст последнего ответа Teil 2 приходит уже после перехода — так он попадёт в ответ, а не потеряется
  sxGo('talk', { tk, part: 't3' }, 'none');
  exClock(ex);
  const go = () => { if (tkLive(tk) && tk.tok === 0) tkListen(); };
  clearTimeout(exLim);
  if (ex.limit) exLim = setTimeout(() => { if (X.ex !== ex || X.tk !== tk) return; toast('Время на планирование вышло', 4000); Sp.stop(); exFinish(); }, SPR.EX_TALK_SEC * 1000);
  ex.pre = '';
  if (Sp.status() === 'none' || Sp.status() === 'off') go(); else Sp.speak([['f1', SPR.examSteps(set).at(-1)[1]]], { rate: S.rate || 1 }).then(go);
}
function exClock(ex) {
  clearInterval(exTick);
  exTick = setInterval(() => { ex.sec = Math.round((Date.now() - ex.t0) / 1000); if (X.ex === ex && (X.scr === 'exam' || X.scr === 'talk')) $('#sx-pos').textContent = clock(ex.sec); }, 1000);
}
// Конец прогона: тексты ответов ложатся в задания набора (старый разбор к новому тексту не относится)
async function exFinish() {
  const ex0 = X.ex;
  if (!ex0 || ex0.fin) return;
  ex0.fin = true; clearTimeout(exLim);
  ex0.tok++; // Whisper: текст последнего ответа приходит уже после «Закончить» — так он попадёт в ответ, а не потеряется
  V.stopAll(true);
  // Whisper отдаёт текст не сразу: итог ждёт ответы, которые ещё распознаются (не дольше полуминуты)
  if (V.engineName() === 'whisper' && ex0.pending.length) {
    toast('Распознаю последние ответы…', 5000);
    await Promise.race([Promise.all(ex0.pending), new Promise(r => setTimeout(r, 30000))]);
    if (X.ex !== ex0) return;
  }
  const ex = X.ex, tk = X.scr === 'talk' ? X.tk : null, mix = X.set.startsWith(SPR.MIX), stOf = p => X.T.st(SPR.srcOf(X.set, p));
  ex.tok++; ex.sec = Math.round((Date.now() - ex.t0) / 1000);
  if (tk) { tk.tok++; ex.txt.t3 = SPR.userLines(tk.log); if (ex.txt.t3) { stOf('t3').dlg = tk.log.slice(0, 60); stOf('t3').dlgT = 'norm'; } X.tk = null; }
  // Новый прогон заменяет ответы прежнего целиком: часть, где ничего не распознано, остаётся пустой, а не со старым текстом.
  // Без распознавания речи прогон идёт только по времени — тогда напечатанные раньше тексты не трогаем.
  for (const p of SPR.ORDER) if (ex.txt[p] || V.canDictate) { const st = stOf(p); (st.txt ||= {})[p] = ex.txt[p]; if (st.ai) delete st.ai[p]; if (st.nq) delete st.nq[p]; if (ex.nq[p] && ex.txt[p]) (st.nq ||= {})[p] = ex.nq[p]; }
  if (V.canDictate && !ex.txt.t3) { delete stOf('t3').dlg; delete stOf('t3').dlgT; }
  // случайный вариант: ответы ложатся в задания своих наборов, а сам прогон считается отдельно
  if (mix) { const st0 = trSt(); st0.mix = { n: (st0.mix?.n || 0) + 1, at: Date.now(), sec: ex.sec }; X.T.save('sp00'); }
  else stOf('t1').exam = { at: Date.now(), sec: ex.sec };
  for (const id of new Set(SPR.ORDER.map(p => SPR.srcOf(X.set, p)))) X.T.save(id);
  // история прогонов: последние двадцать, новый — первым; оценка ИИ дописывается в запись позже
  { const st0 = trSt(), w = SPR.ORDER.reduce((n, p) => n + ex.txt[p].split(/\s+/).filter(Boolean).length, 0);
    st0.hist = [{ at: Date.now(), sec: ex.sec, id: X.set, title: mix ? 'Zufall' : SPR.setOf(X.set).title, w, ...(SPR.paceSum(ex.pace) ? { pace: SPR.paceSum(ex.pace) } : {}) }, ...(st0.hist || [])].slice(0, 20); X.T.save('sp00'); }
  X.ex = null;
  sxGo('exdone', {}, 'replace');
}

// Оценка прогона по критериям DTZ: тексты всех трёх частей уходят ИИ одним запросом, уровни и разбор сохраняются в записи истории
async function exEval() {
  const set = SPR.setOf(X.set), run = trSt().hist?.[0], out = sxBody.querySelector('.ex-ev'), stOf = p => X.T.st(SPR.srcOf(X.set, p));
  if (!set || !out || run?.id !== X.set) return;
  if (!S.key) return toast('Для оценки нужен ключ ИИ: Einstellungen → «Разбор ответов ИИ»', 6000);
  const txt = Object.fromEntries(SPR.ORDER.map(p => [p, stOf(p).txt?.[p] || '']));
  if (Object.values(txt).join(' ').split(/\s+/).filter(Boolean).length < 15) return toast('Оценивать нечего: в прогоне распознано слишком мало текста', 6000);
  spAi?.abort();
  const ctl = spAi = new AbortController();
  let acc = '';
  out.innerHTML = '<p class="muted">Оцениваю прогон…</p>';
  sxShow(out);
  try {
    const res = await explain({ key: S.key, model: S.model, sys: SPR.AI_SYSTEM(S.level), fast: true, signal: ctl.signal,
      user: SPR.evalPrompt(set, { txt, sec: run.sec, pace: run.pace, dlg: stOf('t3').dlg, nq: { t1: stOf('t1').nq?.t1, t2: stOf('t2').nq?.t2 } }) + SPR.FE_TAIL,
      onRestart: () => { acc = ''; },
      onText: d => { acc += d; if (out.isConnected) out.innerHTML = md(SPR.evalParse(SPR.feParse(acc).text).text); } });
    const F = SPR.feParse(res), E = SPR.evalParse(F.text, txt, run.pace, F.list), have = new Set((trSt().fe || []).map(e => e.k));
    run.ev = E.text; run.lv = E.lv; X.T.save('sp00');
    X.fe = TR.errNew(F.list).filter(e => !have.has(e.k));
    const th = feNote(F.list);
    if (out.isConnected) { sxBody.querySelector('.ex-lv')?.remove(); out.insertAdjacentHTML('beforebegin', SPR.lvHtml(E.lv)); out.innerHTML = md(E.text) + SPR.feBox(X.fe) + th; }
  } catch (err) {
    if (ctl.signal.aborted) return;
    if (out.isConnected) out.innerHTML = '';
    toast(err.message || 'ИИ не ответил', 7000);
  }
}

// --- Teil 3 с партнёром-ИИ: слушаем реплику → модель отвечает за партнёра → голос читает ответ → снова слушаем
const tkLive = tk => X.tk === tk && X.scr === 'talk';
function tkDraw() { sxDraw(true); sxBody.scrollTop = sxBody.scrollHeight; }
function tkStart() {
  if (!S.key) return toast('Партнёру нужен ключ ИИ: Einstellungen → «Разбор ответов ИИ»', 6000);
  sxGo('talk', { tk: { log: [], phase: 'idle', tok: 0, live: '', type: trSt().pt || 'norm', pts: [] }, part: 't3' });
}
function tkListen() {
  const tk = X.tk, tok = ++tk.tok;
  let heard = '';
  Sp.stop();
  Object.assign(tk, { phase: 'listen', live: '', err: false });
  tkDraw(); micWait();
  V.dictate({
    wait: 20000, silence: 5000, ...mic(),
    onPace: p => { if (tk.exam && X.ex && X.tk === tk) SPR.paceAdd(X.ex.pace.t3, p); },
    onText: t => { heard = t; const out = sxBody.querySelector('.tr-live'); if (out && t) { out.textContent = t; sxBody.scrollTop = sxBody.scrollHeight; } },
    onEnd: err => {
      if (!tkLive(tk) || tk.tok !== tok) return;
      if (err) toast(err.message, 7000);
      if (!heard.trim()) { tk.phase = 'idle'; return tkDraw(); } // тишина: разговор ждёт, пока вы не нажмёте «Говорить»
      tk.log.push({ who: 'u', t: heard.trim() });
      tkReply();
    },
  });
}
async function tkReply() {
  const tk = X.tk, tok = ++tk.tok, set = SPR.setOf(X.set);
  V.stopAll(); tkAi?.abort();
  const ctl = tkAi = new AbortController();
  Object.assign(tk, { phase: 'think', err: false });
  tkDraw();
  let text, late = false;
  // партнёр не должен молчать бесконечно: через 30 секунд запрос снимается и появляется кнопка «Ответ партнёра ещё раз»
  const limit = setTimeout(() => { late = true; ctl.abort(); }, 30000);
  try {
    text = await explain({ key: S.key, model: S.model, sys: SPR.PARTNER_SYSTEM(set, tk.type), user: SPR.partnerPrompt(set, tk.log), fast: true, quick: true, onText: () => {}, signal: ctl.signal });
  } catch (err) {
    if (!tkLive(tk) || tk.tok !== tok) return;
    toast(late ? 'Партнёр не ответил за 30 секунд. Нажмите «Ответ партнёра ещё раз».' : err.message, 7000);
    Object.assign(tk, { phase: 'idle', err: true });
    return tkDraw();
  } finally { clearTimeout(limit); }
  if (!tkLive(tk) || tk.tok !== tok) return;
  const end = /\[ENDE\]/i.test(text);
  const pm = text.match(/\[\s*P\s*:([\d,\s]*)\]?/i); // отметки обсуждённых пунктов: что отмечено, то не снимается
  if (pm) tk.pts = [...new Set([...(tk.pts || []), ...pm[1].split(',').map(Number).filter(n => n >= 1 && n <= set.t3.points.length)])];
  text = text.replace(/\[\s*P\s*:[^\]]*\]?/gi, '').replace(/\[ENDE\]/gi, '').replace(/[*_#`«»"]/g, '').replace(/\s+/g, ' ').trim();
  if (text) tk.log.push({ who: 'p', t: text });
  tk.phase = 'speak';
  tkDraw();
  const next = () => { if (!tkLive(tk) || tk.tok !== tok) return; if (end) tkEnd(); else if (V.canDictate) tkListen(); else { tk.phase = 'idle'; tkDraw(); } };
  if (!text || Sp.status() === 'none' || Sp.status() === 'off') next();
  else Sp.speak([[SPR.partnerOf(set).code, text]], { rate: S.rate || 1 }).then(next);
}
// Конец разговора: ваши реплики становятся текстом ответа Teil 3, весь разговор сохраняется для разбора
function tkSave(tk) {
  if (!tk.log.some(l => l.who === 'u')) return;
  const id = SPR.srcOf(X.set, 't3'), st = X.T.st(id);
  (st.txt ||= {}).t3 = SPR.userLines(tk.log); st.dlg = tk.log.slice(0, 60); st.dlgT = tk.type || 'norm';
  if (st.ai) delete st.ai.t3;
  X.T.save(id);
}
const tkEnd = () => (X.tk?.exam ? exFinish() : history.back()); // в прогоне — к итогу; иначе назад, на экран задания Teil 3 (разговор сохранится по дороге)

// --- Bild beschreiben: описание фотографии по шагам (разметка — SPR.bildView)
function bdStart(setId) { sxGo('bild', { set: setId, bd: { i: -1, txt: [], phase: 'idle', ex: false, ai: '' } }, X.scr === 'bild' ? 'replace' : 'push'); }
function bdSave(bd) { const st = X.T.st(X.set); st.bild = { n: (st.bild?.n || 0) + (bd.counted ? 0 : 1), at: Date.now(), txt: bd.txt.slice(0, 6) }; bd.counted = true; X.T.save(X.set); }
function bdStep(d) {
  const bd = X.bd, n = SPR.bildSteps(SPR.setOf(X.set)).length;
  V.stopAll(true); Sp.stop();
  Object.assign(bd, { i: clamp(bd.i + d, -1, n), phase: 'idle', ex: false });
  if (bd.i === n) bdSave(bd);
  sxDraw();
}
function bdListen() {
  const bd = X.bd, i = bd.i;
  let heard = '';
  Sp.stop();
  bd.phase = 'listen'; bd.txt[i] = '';
  sxDraw(true); micWait();
  V.dictate({
    wait: 15000, silence: 6000, ...mic(SPR.bildOf(X.set).words.map(w => w[0]).join(', ')),
    onText: t => { heard = t; const o = sxBody.querySelector('.tr-live'); if (o && t && X.bd === bd && bd.i === i) o.textContent = t; },
    onEnd: err => {
      if (X.bd !== bd) return;
      if (err) toast(err.message, 7000);
      // Whisper отдаёт текст не сразу: если шаг уже сменили, ответ всё равно ложится в свой шаг
      if (heard.trim()) bd.txt[i] = heard.trim();
      if (bd.i === i) bd.phase = 'idle'; else if (bd.counted) bdSave(bd);
      if (X.scr === 'bild') sxDraw(true);
    },
  });
}
async function bdAnalyse() {
  const bd = X.bd, set = SPR.setOf(X.set), out = sxBody.querySelector('.bd-ai');
  if (bd.txt.filter(Boolean).join(' ').split(/\s+/).length < 8) return toast('Сначала пройдите шаги: нужен хотя бы короткий текст описания', 5000);
  if (!S.key) return toast('Для проверки нужен ключ ИИ: Einstellungen → «Разбор ответов ИИ»', 6000);
  spAi?.abort();
  const ctl = spAi = new AbortController();
  let acc = '';
  out.innerHTML = '<p class="muted">Сверяю описание с фотографией…</p>';
  sxShow(out);
  try {
    const res = await explain({ key: S.key, model: S.model, sys: SPR.AI_SYSTEM(S.level), user: SPR.bildPrompt(set, bd.txt) + SPR.FE_TAIL, fast: true, signal: ctl.signal,
      onRestart: () => { acc = ''; },
      onText: d => { acc += d; if (out.isConnected) out.innerHTML = md(SPR.feParse(acc).text); } });
    bd.ai = feShow(out, res);
  } catch (err) {
    if (ctl.signal.aborted) return;
    if (out.isConnected) out.innerHTML = '';
    toast(err.message, 7000);
  }
}
// --- Reagieren: реплика партнёра голосом → сразу микрофон → время до первых слов, фразы и пример (разметка — SPR.reactView)
const rxLive = (rx, tok) => X.rx === rx && X.scr === 'react' && rx.tok === tok;
function rxStart() {
  sxGo('react', { rx: { list: SPR.rxPick(), i: 0, phase: 'speak', txt: [], ms: [], hint: false, ai: '', tok: 0 } }, X.scr === 'react' ? 'replace' : 'push');
  rxAsk();
}
function rxAsk() {
  const rx = X.rx, tok = ++rx.tok, L = SPR.rxLine(rx.list[rx.i]);
  V.stopAll(true); Sp.stop();
  Object.assign(rx, { phase: 'speak', hint: false });
  sxDraw();
  const go = () => { if (!rxLive(rx, tok)) return; if (V.canDictate) rxListen(); else { rx.phase = 'done'; sxDraw(true); } };
  if (Sp.status() === 'none' || Sp.status() === 'off') go(); else Sp.speak([[L.v, L.de]], { rate: S.rate || 1 }).then(go);
}
function rxListen() {
  const rx = X.rx, tok = ++rx.tok, i = rx.i;
  let heard = '', t0 = 0;
  const voiced = () => { if (!t0 || rx.ms[i]) return; rx.ms[i] = Date.now() - t0; if (rxLive(rx, tok)) sxBody.querySelector('.rx-bar')?.classList.add('ok'); };
  Sp.stop();
  rx.phase = 'listen'; rx.txt[i] = ''; rx.ms[i] = 0;
  sxDraw(true); micWait();
  V.dictate({
    wait: 8000, silence: 3000, ...mic(),
    onReady: () => { micOn(); t0 = Date.now(); if (rxLive(rx, tok)) sxBody.querySelector('.rx-bar')?.classList.add('run'); }, // отсчёт идёт с момента, когда микрофон действительно слушает
    onVoice: voiced,
    onText: t => { heard = t; if (!t) return; voiced(); const o = sxBody.querySelector('.tr-live'); if (o && rxLive(rx, tok)) o.textContent = t; },
    onEnd: err => {
      if (X.rx !== rx) return;
      if (err && X.scr === 'react') toast(err.message, 7000);
      if (heard.trim()) rx.txt[i] = heard.trim(); // Whisper отдаёт текст не сразу: ответ всё равно ложится в свою реплику
      if (rx.i === i && rx.tok === tok) rx.phase = 'done';
      if (X.scr === 'react' && (rx.i === i && rx.tok === tok || rx.i >= rx.list.length)) sxDraw(true);
    },
  });
}
function rxNext() {
  const rx = X.rx;
  V.stopAll(true); Sp.stop();
  rx.i++;
  if (rx.i < rx.list.length) return rxAsk();
  rx.tok++;
  const st = trSt(), ms = rx.ms.filter(Boolean);
  st.rx = { n: (st.rx?.n || 0) + 1, at: Date.now(), ms: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : 0 };
  X.T.save('sp00');
  sxDraw();
}
async function rxAnalyse() {
  const rx = X.rx, out = sxBody.querySelector('.rx-ai');
  if (!rx.txt.some(Boolean)) return toast('Проверять нечего: ответов в этом раунде нет', 5000);
  if (!S.key) return toast('Для проверки нужен ключ ИИ: Einstellungen → «Разбор ответов ИИ»', 6000);
  spAi?.abort();
  const ctl = spAi = new AbortController();
  let acc = '';
  out.innerHTML = '<p class="muted">Проверяю ответы…</p>';
  sxShow(out);
  try {
    const res = await explain({ key: S.key, model: S.model, sys: SPR.AI_SYSTEM(S.level), user: SPR.rxPrompt(rx) + SPR.FE_TAIL, fast: true, signal: ctl.signal,
      onRestart: () => { acc = ''; },
      onText: d => { acc += d; if (out.isConnected) out.innerHTML = md(SPR.feParse(acc).text); } });
    rx.ai = feShow(out, res);
  } catch (err) {
    if (ctl.signal.aborted) return;
    if (out.isConnected) out.innerHTML = '';
    toast(err.message, 7000);
  }
}
const bdSay = text => trSpeak([['f1', text.replace(/\s*\/\s*/g, ', ')]], true);
// Проверка распознавания в настройках: сказать фразу и увидеть, что услышал выбранный движок
function sttTest() {
  const out = sxBody.querySelector('.stt-out'), put = t => { if (out.isConnected) out.textContent = t; };
  if (V.busy() === 'dict') return V.stopAll();
  if (!V.canDictate) return toast('Распознавание речи в этом браузере недоступно: нужен ключ Groq или Chrome', 6000);
  let heard = '';
  Sp.stop(); put(MIC_WAIT);
  V.dictate({
    wait: 8000, silence: 2500, hint: micHint(),
    onReady: () => put('слушаю — скажите что-нибудь по-немецки'), onState: s => { if (s === 'send') put(MIC_SEND); },
    onText: t => { heard = t; if (t) put(t); },
    onEnd: err => { if (err) { put(''); toast(err.message, 8000); } else if (!heard) put('ничего не распознано'); },
  });
}
function sxClick(el) {
  const act = el.dataset.sx;
  if (act === 'talk') return tkStart();
  if (act === 'tksay') return tkListen();
  if (act === 'tkstop') return V.stopAll();
  if (act === 'tkfirst' || act === 'tkretry') return tkReply();
  if (act === 'tkend') return tkEnd();
  if (act === 'bild') return bdStart(el.dataset.set);
  if (act === 'bnext') return bdStep(1);
  if (act === 'bsay') return bdListen();
  if (act === 'bstop') return V.stopAll();
  if (act === 'bex') { X.bd.ex = true; return sxDraw(true); }
  if (act === 'bexsay') return bdSay(SPR.bildOf(X.set).ex[X.bd.i]);
  if (act === 'bword') return bdSay(SPR.bildOf(X.set).words[+el.dataset.k][0]);
  if (act === 'bai') return bdAnalyse();
  if (act === 'react') return rxStart();
  if (act === 'rstop') return V.stopAll();
  if (act === 'rhint') { X.rx.hint = true; const live = sxBody.querySelector('.tr-live')?.textContent, bar = sxBody.querySelector('.rx-bar')?.className; sxDraw(true); if (live) sxBody.querySelector('.tr-live').textContent = live; if (bar) sxBody.querySelector('.rx-bar').className = bar; return; }
  if (act === 'ragain') return rxAsk();
  if (act === 'rnext') return rxNext();
  if (act === 'rexsay') { const L = SPR.rxLine(X.rx.list[X.rx.i]); return trSpeak([[L.v === 'm1' ? 'f1' : 'm1', L.ex]], true); }
  if (act === 'rai') return rxAnalyse();
  if (act === 'ptype') { trSt().pt = el.dataset.k; X.T.save('sp00'); return sxDraw(true); }
  if (act === 'install') return install();
  if (act === 'sttest') return sttTest();
  if (act === 'go') sxGo(el.dataset.scr);
  else if (act === 'thema') sxGo('thema', { set: el.dataset.id }, X.scr === 'thema' ? 'replace' : 'push');
  else if (act === 'fldel') { const st0 = trSt(); st0.fl = (st0.fl || []).filter(e => e.k !== el.dataset.k); trSave(); sxDraw(true); }
  else if (act === 'hub') history.back();
  else if (act === 'task') sxGo('task', { set: el.dataset.set, part: el.dataset.part, mix: el.dataset.mix || '' }, X.scr === 'task' ? 'replace' : 'push');
  else if (act === 'exam') exStart(el.dataset.set);
  else if (act === 'exmix') exStart(SPR.mixId());
  else if (act === 'exnext') exNext();
  else if (act === 'exeval') exEval();
  else if (act === 'feadd') feAdd(el);
  else if (act === 'exsay') { if (X.ex.phase === 'think') return; exKeep(X.ex); exAsk(false); }
  else if (act === 'exshow') { (X.ex.shown ||= {})[X.ex.i] = true; sxDraw(true); }
  else if (act === 'exopt') { const st0 = trSt(); (st0.exo ||= {})[el.dataset.k] = !st0.exo[el.dataset.k]; trSave(); sxDraw(true); }
  else if (act === 'expo') exportState();
  else if (act === 'reset') {
    if (!confirm(SPR.setOf(X.set).t1 ? 'Стереть отметки, текст ответов и разбор всех трёх заданий этого набора?' : 'Стереть отметки, текст ответа и разбор этого задания?')) return;
    const keep = X.T.states[X.set]?.exam;
    X.T.states[X.set] = { ans: {}, used: 0, ...(keep ? { exam: keep } : {}) }; X.T.save(X.set);
    sxDraw();
  }
}
$('#v-sprechen').addEventListener('click', e => {
  if (!X) return;
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-tr]'))) trClick(b);
  else if ((b = q('[data-sx]'))) sxClick(b);
  else if ((b = q('[data-sp], [data-chk]'))) spClick(b);
  else if ((b = q('[data-t]'))) voiceAct(b.dataset.t, sxBody);
});
$('#sx-back').onclick = () => history.back();
sxBody.addEventListener('change', e => voicePick(e));
// ключ ИИ и уровень
sxBody.addEventListener('input', debounce(e => {
  const el = e.target.closest?.('[data-set]');
  if (!el) return;
  saveSettings({ [el.dataset.set]: el.value.trim() });
  if (el.dataset.set === 'groq') V.setEngine({ key: S.groq });
  if (el.dataset.set === 'theme') applyTheme();
}, 400));

// ---------- запуск
const COLORS = { sepia: ['#f4ecd8', '#3d3223'], light: ['#fbfaf7', '#1f1f1f'], dark: ['#1e1f22', '#cfcdc8'] };
const darkMq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const id = S.theme === 'auto' ? (darkMq.matches ? 'dark' : 'sepia') : S.theme, [bg, fg] = COLORS[id] || COLORS.sepia, st = document.documentElement.style;
  st.setProperty('--bg', bg); st.setProperty('--fg', fg);
  document.documentElement.dataset.dark = id === 'dark' ? '1' : '0';
  $('meta[name=theme-color]').content = bg;
}
darkMq.addEventListener('change', applyTheme);
// Первый запуск: ключ ИИ, голоса и прогресс переносятся из базы приложения для чтения книг, частью которого Sprechen был раньше
async function migrate() {
  if (await DB.get('migrated')) return;
  const old = await DB.importOld();
  if (old) {
    const o = old.settings || {}, n = parseInt((o.look?.bg || '#f4ecd8').slice(1), 16), dark = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 < 0.4;
    if (!(await DB.get('settings'))) await DB.put({ key: o.key || '', model: o.model || '', level: o.level || 'A2', rate: o.rate || 1, theme: dark ? 'dark' : o.look?.theme === 'light' ? 'light' : 'sepia', at: Date.now() }, 'settings');
    const state = Object.fromEntries(Object.entries(old.state || {}).filter(([k]) => /^(sp00|s\d\d)$/.test(k)));
    if (Object.keys(state).length && !(await DB.get('state'))) await DB.put(state, 'state');
    if (old.voices && !(await DB.get('voices'))) await DB.put(old.voices, 'voices');
  }
  await DB.put(Date.now(), 'migrated');
}
async function load() {
  S = { ...S, ...((await DB.get('settings')) || {}), ...setPending };
  applyTheme(); V.setEngine({ key: S.groq });
  if (!dirty.size) LES = (await DB.get('state')) || {};
  TR.setOwn(LES.sp00?.own); TR.setErrs(LES.sp00?.fe);
}
addEventListener('popstate', e => {
  if (!X) return;
  sxLeave();
  Object.assign(X, { mix: '' }, e.state?.x || { scr: 'hub' });
  sxDraw();
});
// Вернулись в приложение: в другой вкладке могли поменять настройки или продвинуться в заданиях
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !X || ['card', 'exam', 'task', 'me', 'recite', 'talk', 'bild', 'react'].includes(X.scr)) return;
  await load(); sxDraw(true);
});
(async () => {
  await migrate();
  await load();
  voicePrefs = (await DB.get('voices')) || {}; Sp.setPrefs(voicePrefs);
  X = { T, scr: 'hub' };
  history.replaceState({ v: 'sprechen', x: { scr: 'hub' } }, '');
  sxDraw();
  Sp.ready();
  // Новая версия скачивается целиком в фоне и включается сама: на главном экране страница перезагружается, в середине занятия — ждёт следующего открытия
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (X?.scr === 'hub') location.reload(); else toast('Приложение обновилось: новая версия включится при следующем открытии', 6000); });
    navigator.serviceWorker.register('sw.js').then(reg => setTimeout(() => reg.update().catch(() => {}), 60000)).catch(() => {});
  }
})();
