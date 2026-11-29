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
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Linux; Android 14' }, configurable: true });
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
console.log(err.length ? err.map(e => '✗ ' + e).join('\n') : 'Диктовка: все проверки прошли');
process.exit(err.length ? 1 : 0);
