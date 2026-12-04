// Проверка диктовки с подставным распознаванием (как Chrome на Android: сеанс кончается после паузы)
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = null, started = 0;
class FakeRec {
  constructor() { last = this; }
  start() { started++; this.live = true; setTimeout(() => this.onstart?.(), 150); }
  stop() { if (!this.live) return; this.live = false; setTimeout(() => this.onend?.(), this.slow ?? 2500); } // сервер отвечает медленно
  abort() { this.live = false; }
  say(finals, interim = '') {
    const results = finals.map(alts => Object.assign(alts.map(t => ({ transcript: t })), { isFinal: true }));
    if (interim) results.push(Object.assign([{ transcript: interim }], { isFinal: false }));
    this.onresult?.({ results });
  }
  end() { this.live = false; this.onend?.(); }
}
// Подставные микрофон, запись и громкость — для движка Whisper
const W = { lvl: 0, tracksStopped: 0, reqs: [], reply: () => ({ ok: true, status: 200, json: async () => ({ text: '' }) }) };
class FakeMR {
  constructor(stream, o) { this.state = 'inactive'; this.mimeType = o?.mimeType || 'audio/webm'; }
  static isTypeSupported(m) { return m.startsWith('audio/webm'); }
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; setTimeout(() => { this.ondataavailable?.({ data: new Blob(['x'.repeat(200)]) }); this.onstop?.(); }, 5); }
}
class FakeAC {
  constructor() { this.state = 'running'; }
  createAnalyser() { return { getFloatTimeDomainData: buf => buf.fill(W.lvl) }; }
  createMediaStreamSource() { return { connect() {} }; }
  resume() {} close() {}
}
globalThis.MediaRecorder = FakeMR; globalThis.AudioContext = FakeAC;
globalThis.fetch = async (url, o) => { W.reqs.push({ url, o }); return W.reply(); };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Linux; Android 14', mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => W.tracksStopped++ }] }) } }, configurable: true });
globalThis.SpeechRecognition = FakeRec;
const V = await import('../js/voicein.js');
const err = [], need = (c, m) => { if (!c) err.push(m); };

// 1. Готовность, копление текста через перезапуск, неподтверждённые слова, быстрая остановка
{
  let text = '', alts = [], ready = 0, ended = null, t1 = 0;
  V.dictate({ onText: (t, a) => { text = t; alts = a; }, onReady: () => ready++, onEnd: e => { ended = e; t1 = Date.now(); } });
  need(ready === 0, 'готовность не должна сообщаться до onstart');
  await sleep(1000); need(ready === 1, 'onReady после запуска');
  last.say([['ich komme aus der Ukraine', 'ich komme aus Ukraine']]);
  need(text === 'ich komme aus der Ukraine' && alts[0] === 'ich komme aus Ukraine', 'первый кусок и его вариант: ' + text + ' / ' + alts);
  last.end(); await sleep(10); // пауза: Android закончил сеанс, диктовка запустила новый
  need(started === 2, 'после паузы распознавание запускается заново');
  await sleep(200); need(ready === 1, 'onReady только один раз');
  last.say([], 'und lebe seit');
  need(text === 'ich komme aus der Ukraine und lebe seit', 'текст копится: ' + text);
  last.end(); await sleep(10); // сеанс оборвался, не подтвердив слова — они не должны пропасть
  need(text === 'ich komme aus der Ukraine und lebe seit', 'неподтверждённые слова сохраняются: ' + text);
  last.say([], 'zwei Jahren hier');
  const t0 = Date.now(); V.stopAll();
  need(ended === null, 'обычная остановка даёт время на последние слова');
  await sleep(700);
  need(ended !== undefined && t1 && t1 - t0 < 600, 'остановка не ждёт медленный сервер: ' + (t1 - t0) + ' мс');
  need(text === 'ich komme aus der Ukraine und lebe seit zwei Jahren hier', 'итог: ' + text);
  need(V.busy() === '', 'после остановки микрофон свободен');
}
// 2. Мгновенная остановка: текст отдаётся в том же вызове
{
  let text = '', ended = false;
  V.dictate({ onText: t => { text = t; }, onEnd: () => { ended = true; } });
  await sleep(200); last.say([['guten Tag']], 'ich heiße');
  V.stopAll(true);
  need(ended && text === 'guten Tag ich heiße', 'stopAll(true) заканчивает сразу: ' + text);
  const old = last; old.onresult?.({ results: [] }); // поздние события старого сеанса никого не трогают
}
// 3. Сервер успел подтвердить слова за время ожидания — берётся подтверждённый текст
{
  let text = '', n = 0;
  V.dictate({ onText: t => { text = t; }, onEnd: () => n++ });
  await sleep(200); last.slow = 100; last.say([], 'am Samstag kan');
  V.stopAll(); const r = last; setTimeout(() => r.say([['am Samstag kann ich']]), 50);
  await sleep(600);
  need(n === 1 && text === 'am Samstag kann ich', 'подтверждённый текст после остановки: ' + text + ' / концов ' + n);
}
// 4. Android присылает кусок повторно, каждый раз длиннее
{
  let text = '';
  V.dictate({ onText: t => { text = t; }, onEnd: () => {} });
  await sleep(200); last.say([['ich'], ['ich gehe'], ['ich gehe ins Kino']]);
  need(text === 'ich gehe ins Kino', 'повторы склеиваются: ' + text);
  V.stopAll(true);
}
// 5. Тишина после слов заканчивает диктовку сама
{
  let n = 0;
  V.dictate({ onText: () => {}, onEnd: () => n++, wait: 2000, silence: 300 });
  await sleep(200); last.slow = 50; last.say([['hallo']]);
  await sleep(600); need(n === 1, 'тишина заканчивает диктовку');
}
// 6. Пока звучит речь, отсчёт тишины не обрывает запись, даже если текст с сервера запаздывает
{
  let n = 0;
  V.dictate({ onText: () => {}, onEnd: () => n++, wait: 2000, silence: 300 });
  await sleep(200); last.slow = 50; last.onaudiostart?.(); last.onspeechstart?.(); last.say([], 'ich möchte');
  await sleep(900); need(n === 0, 'во время речи запись не обрывается');
  last.onspeechend?.(); await sleep(600); need(n === 1, 'после конца речи тишина заканчивает диктовку');
}
// 7. Готовность объявляется по звуку с микрофона, а без него — через 0,7 с после запуска
{
  let ready = 0;
  V.dictate({ onText: () => {}, onEnd: () => {}, onReady: () => ready++ });
  await sleep(200); need(ready === 0, 'сеанс открылся, но звука ещё нет — рано говорить');
  last.onaudiostart?.(); need(ready === 1, 'готовность по audiostart');
  V.stopAll(true);
  V.dictate({ onText: () => {}, onEnd: () => {}, onReady: () => ready++ });
  await sleep(1000); need(ready === 2, 'готовность без audiostart — по времени');
  V.stopAll(true);
}
// ---------- движок Whisper (Groq): запись целиком, конец по тишине в микрофоне, текст одним куском
need(V.engineName() === 'browser', 'без ключа работает браузерный движок');
V.setEngine({ key: 'gsk_test' });
need(V.engineName() === 'whisper' && V.canDictate, 'с ключом включается Whisper');
// 8. Заговорил → замолчал → запись ушла на сервер, титры-галлюцинации убраны, подсказка и ключ переданы
{
  let text = '', n = 0, states = [], ready = 0, e = 'x';
  W.reply = () => ({ ok: true, status: 200, json: async () => ({ text: ' Guten Tag, ich heiße Anna. Untertitel der Amara.org-Community' }) });
  W.lvl = 0.001;
  V.dictate({ wait: 3000, silence: 500, hint: 'Rzeszów', onText: t => { text = t; }, onEnd: x => { n++; e = x; }, onReady: () => ready++, onState: s => states.push(s) });
  await sleep(150); need(ready === 1 && V.busy() === 'dict', 'Whisper: микрофон включился');
  W.lvl = 0.1; await sleep(400); W.lvl = 0.001;
  await sleep(1500); need(n === 0, 'Whisper: короткая пауза запись не обрывает'); // тишина здесь не меньше 2 с
  await sleep(1200);
  need(n === 1 && e === null && text === 'Guten Tag, ich heiße Anna.', 'Whisper: текст после тишины: «' + text + '», концов ' + n);
  need(states.join() === 'rec,send', 'Whisper: состояния rec → send: ' + states);
  const q = W.reqs.at(-1);
  need(q && /groq\.com/.test(q.url) && q.o.headers.Authorization === 'Bearer gsk_test' && /^Ein Deutschlerner.*Rzeszów$/.test(q.o.body.get('prompt')) && q.o.body.get('model') === 'whisper-large-v3' && q.o.body.get('language') === 'de', 'Whisper: запрос с ключом, языком и подсказкой');
  need(W.tracksStopped > 0 && V.busy() === '', 'Whisper: микрофон отпущен');
}
// 9. Тишина: первых слов не дождались — запрос не тратится
{
  let n = 0, text = 'x'; const before = W.reqs.length;
  W.lvl = 0.001;
  V.dictate({ wait: 400, silence: 500, onText: t => { text = t; }, onEnd: () => n++ });
  await sleep(900);
  need(n === 1 && text === 'x' && W.reqs.length === before, 'Whisper: без речи запрос не уходит');
}
// 10. Кнопка «Готово» во время речи и ошибка ключа
{
  let n = 0, e = null;
  W.reply = () => ({ ok: false, status: 401, json: async () => ({}) });
  W.lvl = 0.1;
  V.dictate({ onText: () => {}, onEnd: x => { n++; e = x; } });
  await sleep(300); V.stopAll(); await sleep(100);
  need(n === 1 && /Ключ Groq/.test(e?.message || ''), 'Whisper: неверный ключ даёт понятную ошибку: ' + e?.message);
}
// 11. Остановили раньше, чем включился микрофон
{
  let n = 0; const before = W.reqs.length;
  V.dictate({ onText: () => {}, onEnd: () => n++ });
  V.stopAll(); await sleep(100);
  need(n === 1 && W.reqs.length === before, 'Whisper: остановка до включения микрофона');
}
// 12. Неуверенные куски и чужой язык отбрасываются
{
  let text = 'x', n = 0;
  W.reply = () => ({ ok: true, status: 200, json: async () => ({ text: 'ich gehe nach Hause thank you', segments: [{ text: ' ich gehe nach Hause', no_speech_prob: 0.01, avg_logprob: -0.3 }, { text: ' thank you', no_speech_prob: 0.9, avg_logprob: -0.4 }] }) });
  W.lvl = 0.1;
  V.dictate({ onText: t => { text = t; }, onEnd: () => n++ });
  await sleep(300); V.stopAll(); await sleep(100);
  need(n === 1 && text === 'ich gehe nach Hause', 'Whisper: неуверенный кусок отброшен: ' + text);
  text = 'x'; W.reply = () => ({ ok: true, status: 200, json: async () => ({ text: 'Я иду домой' }) });
  V.dictate({ onText: t => { text = t; }, onEnd: () => n++ });
  await sleep(300); V.stopAll(); await sleep(100);
  need(n === 2 && text === 'x', 'Whisper: текст кириллицей не принимается: ' + text);
}
V.setEngine({ key: '' });
need(V.engineName() === 'browser', 'без ключа снова браузерный движок');
console.log(err.length ? err.map(e => '✗ ' + e).join('\n') : 'Диктовка: все проверки прошли');
process.exit(err.length ? 1 : 0);
