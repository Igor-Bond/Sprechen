// Запросы к ИИ (разбор ответа, реплики партнёра) через Google Gemini или Claude. Ключ хранится только на этом устройстве.
// Чей ключ, видно по нему самому: ключи Google начинаются с «AIza», ключи Claude — с «sk-ant-».
let Anthropic;

const CLAUDE = [
  ['claude-opus-5-5', 'Claude Opus 5.5 — самый точный разбор'],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5 — быстрее и дешевле'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5 — самый быстрый и дешёвый'],
];
// Модели с бесплатным лимитом (список сверен с aistudio.google.com/docs/models 23.11.2026).
// Если выбранная перегружена, исчерпала лимит или снята, запрос сам уходит к следующей по списку.
const GEMINI = [
  ['auto', 'Автоматически — лучшая из доступных ключу'],
  ['gemini-3.8-flash', 'Gemini 3.8 Flash — быстрый и точный'],
  ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite — самый быстрый'],
  ['gemini-3.6-flash', 'Gemini 3.6 Flash — запасной'],
  ['gemini-4-hydrogen', 'Gemini 4 Hydrogen — новое поколение'],
];
export const MODELS = CLAUDE;
const isGoogle = key => !/^sk-ant-/.test(key || '');
export const modelsFor = key => isGoogle(key) ? GEMINI : CLAUDE;
const modelOf = (key, model) => modelsFor(key).some(m => m[0] === model) ? model : modelsFor(key)[0][0];

const system = level => `Ты — преподаватель немецкого языка для русскоязычного читателя уровня ${level}. \
Читатель читает немецкую книгу и просит объяснить слово или фразу. Отвечай по-русски, по существу, без вступлений и без прощаний. \
Немецкие слова и примеры выделяй **жирным**. Используй короткие абзацы и маркированные списки, без таблиц и заголовков.`;

function prompt({ kind, text, sentence }) {
  if (kind === 'word') return `Слово: «${text}»
Предложение из книги: «${sentence}»

Объясни слово именно в этом предложении:
- перевод в этом контексте и начальная форма;
- грамматика: для существительного — род и множественное число; для глагола — три основные формы, вспомогательный глагол и управление; для составного слова — из чего оно состоит;
- какая это форма в предложении (падеж, время, отделяемая приставка) и почему;
- один-два коротких примера с переводом;
- если есть — другие частые значения, одной строкой.`;
  return `Фраза: «${text}»
Контекст из книги: «${sentence}»

Разбери фразу:
- естественный перевод на русский;
- как она устроена грамматически: порядок слов, падежи, времена, отделяемые приставки;
- устойчивые выражения и идиомы, если они здесь есть;
- что из этого стоит запомнить.`;
}

// Как в wordschatz: спрашиваем у Google, какие модели доступны именно этому ключу, и ставим вперёд свежие flash-модели.
// Список живёт до перезагрузки страницы; занятые модели запоминаем на пару минут, чтобы не стучаться в них снова.
const G = { key: '', ranked: null, good: '', quick: '', busy: new Map(), think: new Map() };
// fast: просим модель не «обдумывать» ответ подолгу — у flash-моделей это главная задержка перед первым словом.
// У разных поколений Gemini настройка называется по-разному, поэтому пробуем по очереди; не принята (400) — следующая, последняя — без настройки.
const THINK = [{ thinkingConfig: { thinkingLevel: 'minimal' } }, { thinkingConfig: { thinkingLevel: 'low' } }, { thinkingConfig: { thinkingBudget: 0 } }, null];
// Сеть и перегруженная модель могут не ответить вовсе: без предела ожидания разговор с партнёром зависал на «думает…».
// HEAD — сколько ждать начала ответа (дальше пробуется следующая модель), STALL — сколько ждать очередной кусок уже идущего ответа,
// HEDGE — через сколько, не дождавшись лучшей модели, параллельно спросить быструю.
const HEAD = 12000, STALL = 20000, HEDGE = 3500;
// STAG — сколько ждать молчащую модель, прежде чем параллельно спросить следующую (первую не бросаем: ответит раньше — возьмём её)
const STAG = 4000;
// Снятые модели (404 «no longer available») Google продолжает показывать в списке. Запоминаем их на неделю, чтобы не тратить на них попытки.
const GONE = new Map();
try { for (const [m, t] of Object.entries(JSON.parse(localStorage.getItem('sprechen-gemini-gone')) || {})) if (Date.now() - t < 7 * 864e5) GONE.set(m, t); } catch {}
function gone(m) { GONE.set(m, Date.now()); try { localStorage.setItem('sprechen-gemini-gone', JSON.stringify(Object.fromEntries(GONE))); } catch {} }
function linked(signal) {
  const c = new AbortController();
  if (signal?.aborted) c.abort(); else signal?.addEventListener('abort', () => c.abort(), { once: true });
  return c;
}
const SKIP = /embedding|aqa|vision|image|imagen|tts|audio|veo|live|omni|genie|robotics|computer|gemma|learnlm/i;
function rank(name) {
  if (!/^gemini/i.test(name) || SKIP.test(name) || /transcribe|banana|imagen|veo|lyria|robotics|computer/i.test(name)) return -1; // модели не для текста
  let s = 50;
  if (/flash/i.test(name)) s += 100;
  if (/lite/i.test(name)) s -= 30;
  if (/pro/i.test(name)) s -= 20;            // обычно без бесплатного лимита
  if (/preview|exp/i.test(name)) s -= 40;    // нестабильны и чаще перегружены
  if (/latest/i.test(name)) s -= 10;
  const v = name.match(/gemini-(\d+(?:\.\d+)?)/);
  if (v) s += parseFloat(v[1]) * 10;
  return s;
}
async function ranked(key, signal) {
  if (G.key !== key) Object.assign(G, { key, ranked: null, good: '', busy: new Map() });
  if (G.ranked) return G.ranked;
  try { await fetchList(key, signal); } catch (err) { if (signal?.aborted) throw err; }
  return G.ranked || GEMINI.map(m => m[0]).filter(m => m !== 'auto');
}
async function fetchList(key, signal) {
  let r;
  const ctl = linked(signal), t = setTimeout(() => ctl.abort(), 8000);
  try {
    r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { signal: ctl.signal, headers: { 'x-goog-api-key': key } });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error('Не удалось связаться с Google. Проверьте интернет.');
  } finally { clearTimeout(t); }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw new Error([400, 401, 403].includes(r.status) ? 'Ключ Google не принят. Проверьте его.' : `Google не отдал список моделей (${r.status}).`);
  const list = (data.models || [])
    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => { const id = m.name.replace(/^models\//, ''); return [id, m.displayName || '', rank(id)]; })
    .filter(m => m[2] > 0).sort((a, b) => b[2] - a[2]);
  if (!list.length) throw new Error('Для этого ключа нет подходящих моделей Gemini.');
  G.ranked = list.map(m => m[0]);
  setList(list.slice(0, 12).map(m => [m[0], m[1] && m[1] !== m[0] ? `${m[1]} (${m[0]})` : m[0]]));
  return list.length;
}
// Список в настройках: тот же массив (его сравнивают по ссылке), содержимое меняется на месте и помнится на устройстве
function setList(items, save = true) {
  GEMINI.splice(1, GEMINI.length, ...items);
  if (save) try { localStorage.setItem('sprechen-gemini-models', JSON.stringify(items)); } catch {}
}
try { const saved = JSON.parse(localStorage.getItem('sprechen-gemini-models')); if (Array.isArray(saved) && saved.length) setList(saved, false); } catch {}
/** Кнопка «Обновить список моделей»: заново спрашивает у Google, что доступно ключу. Возвращает число моделей. */
export async function refreshModels(key) {
  if (!key || !isGoogle(key)) throw new Error('Сначала вставьте ключ Google Gemini.');
  if (G.key !== key) Object.assign(G, { key, ranked: null, good: '', busy: new Map() });
  G.busy.clear();
  return fetchList(key);
}

// Gemini: потоковый ответ через REST, без SDK
async function gemini({ key, model, level, kind, text, sentence, sys, user, fast, quick, onText, onRestart, signal }) {
  const base = {
    systemInstruction: { parts: [{ text: sys ?? system(level) }] },
    contents: [{ role: 'user', parts: [{ text: user ?? prompt({ kind, text, sentence }) }] }],
  };
  // Сначала выбранная модель, затем остальные: перегрузка (503), лимит (429) и снятая модель (404) — повод попробовать следующую
  const all = await ranked(key, signal);
  const now = Date.now();
  // quick (реплика партнёра): важнее скорость, чем глубина, поэтому вперёд идут lite-модели
  let queue = [...new Set(quick ? [G.quick, ...all.filter(m => /lite/i.test(m)), model, G.good, ...all] : [model, G.good, ...all])].filter(m => m && m !== 'auto' && !GONE.has(m));
  const free = queue.filter(m => !(G.busy.get(m) > now));
  queue = free.length ? free : queue;
  // быстрый запрос: до шести больших моделей и до трёх lite — отказ приходит за секунду-две, так что длинная очередь стоит недорого
  queue = fast && !quick ? [...queue.filter(m => !/lite/i.test(m)).slice(0, 6), ...queue.filter(m => /lite/i.test(m)).slice(0, 3)] : queue.slice(0, 8);
  let last = 0, msg = '', fatal = false;
  const seen = new Set();
  // Одна модель: перебор настроек «обдумывания», предел ожидания. Возвращает { r, ctl, m } или null (тогда last и msg говорят почему).
  const attempt = async (m, outer) => {
    for (let vi = fast ? G.think.get(m) ?? 0 : THINK.length - 1; ; vi++) {
      const body = JSON.stringify(THINK[vi] ? { ...base, generationConfig: THINK[vi] } : base);
      const ctl = linked(outer);
      let slow = false, r;
      const t = setTimeout(() => { slow = true; ctl.abort(); }, fast ? HEAD : HEAD * 2);
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse`, {
          method: 'POST', signal: ctl.signal, body,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        });
      } catch {
        if (outer.aborted) return null;
        if (!slow) throw new Error('Не удалось связаться с Google. Проверьте интернет.');
        last = 503; msg = ''; seen.add(503); G.busy.set(m, Date.now() + 120000); return null; // модель молчит — считаем её занятой
      } finally { clearTimeout(t); }
      if (r.ok) { if (fast) G.think.set(m, vi); return { r, ctl, m }; }
      const status = r.status, text = (await r.json().catch(() => null))?.error?.message || '';
      if (status === 400 && THINK[vi] && !/API key/i.test(text)) continue; // настройку не приняли — пробуем следующую
      if (fast && status !== 400) G.think.set(m, vi);
      last = status; msg = text; seen.add(status);
      if (![404, 429, 500, 503].includes(status)) { fatal = true; return null; }
      if (status === 404) gone(m);
      G.busy.set(m, Date.now() + 120000);
      if (G.good === m) G.good = '';
      if (G.quick === m) G.quick = '';
      return null;
    }
  };
  // Модели спрашиваются по очереди; отказала — сразу следующая. В быстром запросе, если модель молчит дольше STAG,
  // следующая спрашивается параллельно. Побеждает первая ответившая, опоздавшие ответы обрываются.
  const chain = (list, ctl) => new Promise((res, rej) => {
    let i = 0, running = 0, over = false, timer = 0;
    const finish = x => { if (!over) { over = true; clearTimeout(timer); res(x); } };
    const next = () => {
      clearTimeout(timer);
      if (over) return;
      if (fatal || ctl.signal.aborted || i >= list.length) { if (!running) finish(null); return; }
      const m = list[i++]; running++;
      attempt(m, ctl.signal).then(x => {
        running--;
        if (x && over) x.ctl.abort(); else if (x) finish({ ...x, own: ctl }); else next();
      }, e => { running--; if (!over) { over = true; clearTimeout(timer); rej(e); } });
      if (fast) timer = setTimeout(next, STAG);
    };
    next();
  });
  // Большие бесплатные модели часто перегружены и отвечают отказом лишь через 10–12 секунд. Поэтому для быстрых запросов:
  // если лучшая модель не начала отвечать за HEDGE, параллельно спрашивается lite-модель, и берётся тот ответ, что пришёл первым.
  // once — один полный заход: выбрать ответившую модель и дочитать её ответ. emit — показывать ли текст по мере прихода.
  const once = async emit => {
  const lites = fast && !quick ? queue.filter(m => /lite/i.test(m)) : [], lite = lites[0];
  const main = lite ? queue.filter(m => !lites.includes(m)) : queue;
  const cA = linked(signal), cB = linked(signal);
  let win;
  if (!lite || !main.length) win = await chain(queue, cA);
  else {
    let started = false, resB;
    const pA = chain(main, cA), pB = new Promise(res => { resB = res; });
    const startB = () => { if (!started) { started = true; resB(chain(lites, cB)); } };
    const timer = setTimeout(startB, HEDGE);
    try {
      win = await new Promise((res, rej) => {
        let left = 2;
        const done = x => { if (x) res(x); else if (!--left) res(null); };
        pA.then(x => { if (!x) startB(); done(x); }, rej);
        pB.then(done, () => done(null));
      });
    } finally { clearTimeout(timer); started = true; }
    if (win) (win.own === cA ? cB : cA).abort();
  }
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (!win) {
    if (last === 400 && /API key/i.test(msg) || last === 401 || last === 403) throw new Error('Ключ Google не принят. Проверьте его в настройках.');
    // причина называется по самому частому случаю: перегрузка важнее лимита, лимит важнее снятой модели
    if (seen.has(503) || seen.has(500)) throw new Error('Модели Gemini сейчас перегружены. Попробуйте через минуту.');
    if (seen.has(429)) throw new Error('Исчерпан лимит запросов Gemini на всех моделях. Попробуйте позже.');
    if (last === 404) throw new Error('Модели Gemini недоступны для вашего ключа.');
    throw new Error(`Ошибка Gemini (${last}): ${msg}`);
  }
  const r = win.r, live = win.ctl;
  if (quick) G.quick = win.m; else if (win.own === cA) G.good = win.m;
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', out = '', blocked = '', fin = '';
  for (;;) {
    let value, done, stalled = false;
    const t = setTimeout(() => { stalled = true; live.abort(); reader.cancel().catch(() => {}); }, STALL);
    try { ({ value, done } = await reader.read()); } catch (err) {
      if (signal?.aborted) throw err;
      stalled = true;
    } finally { clearTimeout(t); }
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (stalled) {
      if (out) break; // ответ оборвался на середине — ниже он будет запрошен заново
      throw new Error('Gemini начал отвечать и замолчал. Попробуйте ещё раз.');
    }
    if (done) break;
    buf += value;
    const lines = buf.split(/\r?\n/); buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      let j; try { j = JSON.parse(line.slice(5)); } catch { continue; }
      blocked ||= j.promptFeedback?.blockReason || '';
      fin = j.candidates?.[0]?.finishReason || fin;
      const part = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      if (part) { out += part; if (emit) onText(part); }
    }
  }
  if (!out) throw new Error(blocked ? 'Gemini отказался отвечать на этот запрос.' : 'Gemini вернул пустой ответ. Попробуйте ещё раз.');
  return { out, ok: fin === 'STOP', m: win.m };
  };
  // Перегруженный Google иногда обрывает ответ на середине (поток кончается без отметки STOP). Тогда тот же запрос
  // уходит следующей модели — до двух раз; если целого ответа так и нет, отдаётся самый длинный из полученных.
  let best = '';
  for (let n = 0; n < 3; n++) {
    let x;
    try { x = await once(n === 0 || !!onRestart); } catch (err) { if (signal?.aborted || !best) throw err; break; }
    if (x.ok) return x.out;
    if (x.out.length > best.length) best = x.out;
    G.busy.set(x.m, Date.now() + 120000); if (G.good === x.m) G.good = ''; if (G.quick === x.m) G.quick = '';
    queue = queue.filter(m => m !== x.m);
    if (!queue.length || n === 2) break;
    onRestart?.();
  }
  return best;
}

// sys и user — свой системный текст и свой запрос вместо разбора слова (так спрашивает раздел Sprechen); fast — отвечать без долгого обдумывания
export async function explain({ key, model, level, kind, text, sentence, sys, user, fast, quick, onText, onRestart, signal }) {
  model = modelOf(key, model);
  if (isGoogle(key)) return gemini({ key, model, level, kind, text, sentence, sys, user, fast, quick, onText, onRestart, signal });
  try {
    Anthropic ??= (await import('https://esm.sh/@anthropic-ai/sdk')).default;
  } catch {
    throw new Error('Нет соединения с интернетом — ИИ-разбор недоступен. Словарь работает офлайн.');
  }
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  try {
    const stream = client.messages.stream({
      model,
      max_tokens: 8000,
      system: sys ?? system(level),
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: user ?? prompt({ kind, text, sentence }) }],
    }, { signal });
    stream.on('text', onText);
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') throw new Error('Модель отказалась отвечать на этот запрос.');
    return msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  } catch (err) {
    if (signal?.aborted) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new Error('Ключ API не принят. Проверьте его в настройках.');
    if (err instanceof Anthropic.RateLimitError) throw new Error('Превышен лимит запросов. Попробуйте чуть позже.');
    if (err instanceof Anthropic.APIConnectionError) throw new Error('Не удалось связаться с сервером. Проверьте интернет.');
    if (err instanceof Anthropic.APIError) throw new Error(`Ошибка API (${err.status}): ${err.message}`);
    throw err;
  }
}
