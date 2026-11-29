// Микрофон для Sprechen: запись ответа, чтобы послушать себя, и распознавание речи в текст для разбора.
// Запись живёт только в памяти страницы. Распознавание в Chrome идёт через серверы Google и требует интернета.
const Rec = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canRecord = !!(globalThis.navigator?.mediaDevices?.getUserMedia && globalThis.MediaRecorder);
export const canDictate = !!Rec();

let active = null; // { kind: 'rec' | 'dict', stop() }
export const busy = () => active?.kind || '';
export function stopAll(now = false) { const a = active; active = null; a?.stop(now); }

const micError = err => new Error(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'Нет доступа к микрофону: разрешите его для этого сайта в настройках браузера'
  : err?.name === 'NotFoundError' ? 'Микрофон не найден' : 'Не удалось включить микрофон');

// Запись: onStop(blob | null) вызывается, когда запись остановлена (кнопкой, сменой страницы или по лимиту maxSec)
export async function record({ onStop, maxSec = 300 }) {
  stopAll();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) { throw micError(err); }
  const chunks = [], mr = new MediaRecorder(stream);
  const me = { kind: 'rec', stop: () => { if (mr.state !== 'inactive') mr.stop(); } };
  const limit = setTimeout(() => me.stop(), maxSec * 1000);
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    clearTimeout(limit);
    for (const t of stream.getTracks()) t.stop();
    if (active === me) active = null;
    onStop(chunks.length ? new Blob(chunks, { type: mr.mimeType || 'audio/webm' }) : null);
  };
  active = me;
  mr.start();
}

// Диктовка: onText(текст целиком, [другие варианты распознавания]) при каждом новом куске, onEnd(ошибка | null) в конце,
// onReady() — когда микрофон действительно начал слушать (до этого сказанное пропадает).
// На Android распознавание само замолкает после паузы — пока диктовку не остановили, оно запускается заново, и текст копится.
// wait — сколько миллисекунд ждать первых слов, silence — сколько тишины после слов считается концом ответа (0 — ждать кнопку «стоп»).
// Остановка не ждёт сервер: на последние слова даётся GRACE миллисекунд, дальше берётся то, что уже услышано.
// stopAll(true) заканчивает сразу — когда текст нужен вызывающему в ту же секунду.
const GRACE = 450;
export function dictate({ onText, onEnd, onReady, wait = 0, silence = 0 }) {
  stopAll();
  const android = /Android/i.test(navigator.userAgent);
  // segs — законченные куски: у каждого несколько вариантов распознавания (первый — основной); cur — куски идущего сеанса; interim — ещё не подтверждённые слова
  let segs = [], cur = [], interim = '', on = true, ended = false, ready = false, fail = null, r, timer = 0, grace = 0, readyT = 0, speaking = false;
  const join = k => [...segs, ...cur].map(a => a[k] ?? a[0]).concat(interim).join(' ').replace(/\s+/g, ' ').trim();
  const emit = () => { const text = join(0), alts = [...new Set([1, 2, 3].map(join))].filter(t => t && t !== text); onText(text, alts); return text; };
  // сеанс закончился: его куски уходят в общий текст; слова, которые сервер не успел подтвердить, не теряются
  const commit = () => { segs.push(...cur); if (interim.trim()) segs.push([interim.trim()]); cur = []; interim = ''; };
  const finish = () => {
    if (ended) return;
    ended = true; on = false; clearTimeout(timer); clearTimeout(grace); clearTimeout(readyT);
    commit();
    if (active === me) active = null;
    try { r.onresult = r.onend = r.onerror = r.onstart = null; r.abort(); } catch { /* уже остановлено */ }
    emit();
    onEnd(fail);
  };
  const me = { kind: 'dict', stop: now => {
    if (ended) return;
    on = false; clearTimeout(timer);
    if (now) return finish();
    try { r.stop(); } catch { /* уже остановлено */ }
    if (!grace) grace = setTimeout(finish, GRACE);
  } };
  const arm = ms => { clearTimeout(timer); timer = ms && on ? setTimeout(() => { if (active === me) stopAll(); }, ms) : 0; };
  const long = () => Math.max(silence * 2, 10000); // предел на случай, если браузер так и не сообщит о конце речи
  const start = () => {
    r = new (Rec())();
    r.lang = 'de-DE'; r.interimResults = true; r.continuous = !android; r.maxAlternatives = 4;
    // «Готов» — это когда пошёл звук с микрофона (audiostart), а не когда сеанс только открылся: между ними на телефоне проходит до полусекунды.
    // Если браузер audiostart не присылает, готовность объявляется через 0,7 с после start.
    const go = () => { clearTimeout(readyT); if (!ready && !ended) { ready = true; onReady?.(); } };
    r.onaudiostart = go;
    r.onstart = () => { if (!ready) { clearTimeout(readyT); readyT = setTimeout(go, 700); } };
    // Тишина считается от конца речи, а не от последнего распознанного слова: текст с сервера приходит с опозданием,
    // и длинную фразу без промежуточных результатов отсчёт иначе оборвал бы на полуслове.
    r.onspeechstart = () => { speaking = true; if (on && silence) arm(long()); };
    r.onspeechend = () => { speaking = false; if (on && silence) arm(silence); };
    r.onresult = e => {
      if (ended) return;
      cur = []; interim = '';
      for (const res of e.results) {
        if (!res.isFinal) { interim += res[0].transcript; continue; }
        const alt = [...res].map(a => a.transcript.trim()).filter(Boolean);
        if (!alt.length) continue;
        // Chrome на Android иногда присылает один и тот же кусок несколько раз, каждый раз длиннее: остаётся последний
        const prev = cur.at(-1);
        if (android && prev && alt[0].toLowerCase().startsWith(prev[0].toLowerCase())) cur[cur.length - 1] = alt; else cur.push(alt);
      }
      if (emit()) arm(speaking ? long() : silence);
    };
    r.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      on = false;
      fail = new Error(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Нет доступа к микрофону или распознаванию речи: разрешите микрофон для этого сайта'
        : e.error === 'network' ? 'Распознаванию речи нужен интернет' : e.error === 'language-not-supported' ? 'Распознавание немецкой речи на этом устройстве недоступно'
        : 'Распознавание речи не сработало (' + e.error + ')');
    };
    r.onend = () => {
      if (ended) return;
      commit();
      if (on && speaking) { speaking = false; arm(join(0) ? silence : wait); } // сеанс кончился, не сообщив о конце речи: тишина считается отсюда
      if (on) { try { start(); return; } catch { /* не запустилось — заканчиваем */ } }
      finish();
    };
    r.start();
  };
  active = me;
  arm(wait);
  try { start(); } catch { ended = true; clearTimeout(timer); active = null; onEnd(new Error('Распознавание речи не запустилось')); }
}
