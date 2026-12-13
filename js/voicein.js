// Микрофон для Sprechen: запись ответа, чтобы послушать себя, и распознавание речи в текст для разбора.
// Запись живёт только в памяти страницы. Распознавание в Chrome идёт через серверы Google и требует интернета.
const Rec = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const canRecord = !!(globalThis.navigator?.mediaDevices?.getUserMedia && globalThis.MediaRecorder);
// Два движка распознавания. Браузерный (Web Speech) работает без ключа, но на телефоне теряет слова на паузах.
// Whisper (large-v3-turbo на серверах Groq) включается своим бесплатным ключом: запись идёт сплошная и отправляется после ответа.
let engine = { key: '' };
export let canDictate = !!Rec();
export const engineName = () => (engine.key && canRecord ? 'whisper' : Rec() ? 'browser' : '');
export function setEngine(e) { engine = { key: String(e?.key || '').trim() }; canDictate = !!engineName(); }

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
// onVoice() — человек заговорил (может прийти несколько раз). onState('send') — запись ушла на распознавание (только Whisper); hint — имена и названия, которые распознаванию стоит знать.
export function dictate(opts) { return engineName() === 'whisper' ? dictateWhisper(opts) : dictateBrowser(opts); }

const WHISPER_URL = 'https://api.groq.com/openai/v1/audio/transcriptions', MAX_REC = 300000;
// На тишине Whisper иногда «слышит» титры из обучающих видео — такие хвосты убираются
const HALLU = /(Untertitel(ung)?\s+(der|von|im Auftrag)\b.*$|Vielen Dank fürs Zuschauen[.!]?|\S*Amara\.org\S*|Copyright WDR.*$)/gi;
// Темп и паузы одного ответа по времени слов: items — [{ s, e, n }] в секундах (n — сколько слов в куске, обычно одно).
// first — сколько прошло до первого слова, span — от первого слова до последнего (с паузами), gaps — паузы не короче PAUSE.
export const PAUSE = 2.5;
export function paceOf(items) {
  const w = (items || []).filter(x => Number.isFinite(x?.s) && Number.isFinite(x?.e) && x.e >= x.s).sort((a, b) => a.s - b.s);
  if (!w.length) return null;
  const gaps = [];
  for (let i = 1; i < w.length; i++) { const g = w[i].s - w[i - 1].e; if (g >= PAUSE) gaps.push(Math.round(g * 10) / 10); }
  return { n: w.reduce((n, x) => n + (x.n || 1), 0), first: Math.round(w[0].s * 10) / 10, span: Math.round((w.at(-1).e - w[0].s) * 10) / 10, gaps };
}
async function transcribe(blob, hint, timed = true) {
  const fd = new FormData(), type = blob.type || 'audio/webm';
  // время каждого слова — для темпа и пауз; если сервер такого запроса не примет, он повторяется без этого
  if (timed) { fd.append('timestamp_granularities[]', 'word'); fd.append('timestamp_granularities[]', 'segment'); }
  fd.append('file', blob, 'speech.' + (type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'));
  // Полная модель large-v3 (не turbo): она заметно лучше понимает немецкий с акцентом. Язык задан жёстко, а подсказка начинается
  // с немецкой фразы — без этого на невнятной записи Whisper сбивается на английский или русский.
  // Подсказка режется с начала: Whisper учитывает только её конец, а там стоит самое важное — ожидаемая фраза.
  fd.append('model', 'whisper-large-v3'); fd.append('language', 'de'); fd.append('temperature', '0'); fd.append('response_format', 'verbose_json');
  fd.append('prompt', ('Ein Deutschlerner spricht langsam Deutsch. ' + String(hint || '')).trim().slice(-700));
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  let r;
  try { r = await fetch(WHISPER_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + engine.key }, body: fd, signal: ctl.signal }); }
  catch { throw new Error(ctl.signal.aborted ? 'Whisper не ответил за 25 секунд' : 'Нет связи с сервером распознавания (Groq)'); }
  finally { clearTimeout(t); }
  if (r.status === 400 && timed) return transcribe(blob, hint, false);
  if (!r.ok) throw new Error(r.status === 401 ? 'Ключ Groq не подходит: проверьте его в Einstellungen' : r.status === 429 ? 'Лимит Groq на сейчас исчерпан: подождите минуту или уберите ключ Groq в Einstellungen'
    : r.status === 413 ? 'Запись слишком длинная для распознавания' : 'Распознавание Whisper не сработало (' + r.status + ')');
  const j = await r.json();
  // Куски, в которых модель сама не уверена, что это речь, выбрасываются: это шум, вдох или чужой голос вдалеке
  const segs = Array.isArray(j.segments) ? j.segments.filter(s => !(s.no_speech_prob > 0.6) && !(s.avg_logprob < -1.2)) : null;
  const text = String(segs ? segs.map(s => s.text).join(' ') : j.text || '').replace(HALLU, ' ').replace(/\s+/g, ' ').trim();
  if (!text || /[а-яёіїєґ]/i.test(text)) return { text: '', pace: null };
  // слова берутся только из кусков, признанных речью; нет времени слов — темп считается грубее, по кускам
  const inSeg = x => !segs || segs.some(s => x.start >= s.start - 0.05 && x.end <= s.end + 0.05);
  const items = Array.isArray(j.words) && j.words.length ? j.words.filter(inSeg).map(x => ({ s: x.start, e: x.end })) : (segs || []).map(s => ({ s: s.start, e: s.end, n: String(s.text).trim().split(/\s+/).filter(Boolean).length }));
  return { text, pace: paceOf(items) }; // кириллица в немецком ответе — модель ушла не в тот язык: лучше «не распознано», чем чужой текст
}
// Whisper: микрофон пишется целиком, конец ответа определяется по громкости (тишина после речи), запись уходит на сервер, текст приходит один раз.
// Тишина здесь настоящая, а не «давно не было текста», поэтому ждать её можно меньше, чем в браузерном движке.
function dictateWhisper({ onText, onEnd, onReady, onState, onVoice, onPace, wait = 0, silence = 0, hint = '' }) {
  stopAll();
  const quiet = silence ? Math.max(2000, silence * 0.6) : 0, chunks = [];
  let ended = false, stopping = false, stream = null, mr = null, ctx = null, tick = 0, spoke = false, peak = 0, t0 = 0;
  const finish = (text, err) => {
    if (ended) return;
    ended = true; clearInterval(tick);
    if (active === me) active = null;
    try { ctx?.close(); } catch { /* уже закрыт */ }
    for (const t of stream?.getTracks() || []) t.stop();
    if (text) onText(text, []);
    onEnd(err || null);
  };
  const me = { kind: 'dict', stop: () => {
    if (ended || stopping) return;
    stopping = true; clearInterval(tick);
    if (mr && mr.state !== 'inactive') mr.stop(); else finish('', null); // микрофон ещё не включился — отправлять нечего
  } };
  active = me;
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }).then(s => {
    if (ended) { for (const t of s.getTracks()) t.stop(); return; }
    stream = s;
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported?.(m));
    mr = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      for (const t of s.getTracks()) t.stop();
      // речи не было (или почти не было слышно) — запрос не тратится
      if (!chunks.length || !(spoke || (peak > 0.004 && Date.now() - t0 > 1200))) return finish('', null);
      onState?.('send');
      try { const r = await transcribe(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }), hint); if (r.text && r.pace && !ended) onPace?.(r.pace); finish(r.text, null); } catch (err) { finish('', err); }
    };
    mr.start(); t0 = Date.now();
    // громкость микрофона: по ней видно, что человек заговорил и что он замолчал
    let level = null;
    try {
      ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
      const an = ctx.createAnalyser(), buf = new Float32Array(1024);
      an.fftSize = 1024; ctx.createMediaStreamSource(s).connect(an); ctx.resume?.();
      level = () => { an.getFloatTimeDomainData(buf); let sum = 0; for (const v of buf) sum += v * v; return Math.sqrt(sum / buf.length); };
    } catch { level = null; }
    onReady?.(); onState?.('rec');
    let floor = 0.01, loud = 0, last = 0;
    tick = setInterval(() => {
      const now = Date.now();
      if (now - t0 > MAX_REC) return me.stop();
      if (!level || ctx.state !== 'running') { spoke = true; return; } // громкость недоступна: слушаем до кнопки «Готово»
      const v = level();
      peak = Math.max(peak, v);
      floor = v < floor ? v : Math.min(floor * 1.01 + 1e-5, 0.05); // фоновый шум: быстро вниз, медленно вверх
      if (v > Math.max(0.008, floor * 3.5)) { loud++; if (loud >= 2) { if (!spoke) onVoice?.(); spoke = true; last = now; } } else loud = 0;
      if (!spoke && wait && now - t0 > wait) return me.stop();
      if (spoke && quiet && now - last > quiet) me.stop();
    }, 60);
  }).catch(err => finish('', micError(err)));
}

function dictateBrowser({ onText, onEnd, onReady, onVoice, wait = 0, silence = 0 }) {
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
    r.onspeechstart = () => { onVoice?.(); speaking = true; if (on && silence) arm(long()); };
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
