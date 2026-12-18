// Офлайн-режим и обновления. Приложение всегда открывается из кеша одной версии — целиком старой или целиком новой.
// Раньше файлы брались из сети по одному, и сразу после публикации часть могла прийти старой, часть новой: экран оставался пустым.
// Теперь новая версия сначала скачивается вся, каждый файл сверяется с отпечатком из списка ниже, и только потом включается.
// VERSION и FILES пишет tools/make-sw.mjs — его нужно запускать перед каждой публикацией.
const PREFIX = 'sprechen-b1-';
const VERSION = '9aef4fc6a0';
const FILES = {
  'app.css': '64ec0da7eabb0863dc22d55b1f8e2a9b8df29d9d6cbd931c55ca86c451674093',
  'app.js': 'cef6ed8d6e140e68770daa3dea1f9117bcf582a46178ec05d728e8e737dc1fe3',
  'assets/arbeit.jpg': 'bb970d414c995c6f3d887843ad49c42c0c8a6456feadf4fee3affb42e9a21d35',
  'assets/arzt.jpg': '7612292144e7652f365f1252654c69d84e722e41395091b588e0e9c5d975fffb',
  'assets/bahnhof.jpg': '16406051ab59e6597a4b2e5dac36f84d066c943d8485b90a288ddf02e596335b',
  'assets/bus.jpg': 'cb911a0e9fa5318ef87b5728add03c33b2819be682dce54db17643c5962855df',
  'assets/essen.jpg': '993527acda9c2d0ab3a4e4f2442eb52da5df120e0e25e682af130181e28bb91a',
  'assets/feier.jpg': 'f18ec2298ec0366056fa2de2e4510935d0b793388fd78f2d04964a78774d59da',
  'assets/handy.jpg': '99c067af5be2f20d9a6df23fe1f826bdd7517d39bb1a75af2aaa4c2ccf94b691',
  'assets/kasse.jpg': '6c54dad36f81d99e5f529b2631297f766ce2d0636679a909d63db03feb18095e',
  'assets/kochen.jpg': 'baccd0e6e724037ad9a90f6b412074b555c1a337cb3045101933e18286b99273',
  'assets/kurs.jpg': '5ce4330fc8c4ae87e3d29d53c34049de9765d19969c5fb9c11919913761b0964',
  'assets/lernen.jpg': '91a8d5d23ed3297382d0234db392bb2fd9f46a885a7ce90a53a5054226417624',
  'assets/markt.jpg': 'd61702210562fa951bdcdb0ad784c37cb8653d1b46e8fac6e583ac74023df2c0',
  'assets/park.jpg': '42e569c51d3cf210f37a2b876a30f04ea5756f6f7a5a8bb9b5fea94ef77bcff9',
  'assets/spielplatz.jpg': 'adf1087ff08d7def796cca2d3b8c825e511a4fdde6c69279b7e006a1dc8cba9e',
  'assets/sport.jpg': '78393dbe7c2c9746850d32469c0a3fbbd6330079f7b22f1a737448aac5eaa40c',
  'assets/umzug.jpg': '2e8729ea19ad317b1c2f9798c722f7798467b22da384c417b326eac13f4ac7cb',
  'icon-192.png': '7cc74c02938f976a0001c3240785aa97cc82a6dd2c5571bd76e135543953ca44',
  'icon-512.png': 'd8774fbeda6d42efea91a4b59bb9412b7a8aa4595c5d2579a0c3bc29942e169c',
  'icon.svg': '394a52b85af501e2f4642864418b11787983424273b27d82617791b3d4ed2b99',
  'index.html': '8bd63acec8def52297182fcc7a455bab7ad236beb661547df33a20fb26e592b3',
  'js/data/bild.js': '9cfc30cac5c8e793a5bbcd769de80c4b35b296c1e9dd50e3e8d503ca366f77ae',
  'js/data/bilder.js': 'a35d10e4653caab76e538780496d417693aa18bd939655a16378867c74571d13',
  'js/data/index.js': 'bdfb66ff60d1f8aad229041672852ed7e049b1731ae34111bfcad917e3f00e83',
  'js/data/phrases.js': '83b03d3996be7c67cb76253976e3ac13726f46170366a275c81b68cf817439c2',
  'js/data/plans.js': '22c01dade74f35a7de5c8bba17ac3db1ddc4465be4483046152c0f5d85ea63f4',
  'js/data/react.js': '05e1a494f6cda3421caa2e7920bc846dcd8a5868a27f978e0ed1d4557a579759',
  'js/data/s01.js': '47aeb50bddcee066f1256a2f06e49cab0430fcc4ec3615c7ccfdccbcf3853856',
  'js/data/s02.js': 'b436672e2f1979612898053a693522ff524358d24b6aa538a916598e401cd62f',
  'js/data/s03.js': '39411695be04d3b0bbbde1b2a1f4ea6a69c0ab15f91d9bb88bbad67f51125df5',
  'js/data/s04.js': 'ef92a2e3b16a5cf822d4f36e139e3aa3b2222e5deaa15db0591ee02a26a9fc8a',
  'js/data/s05.js': '019693a295875f9bba77533fe8d23adad900374d5534bfa2283141f6f7e16cb6',
  'js/data/s06.js': '85ef98e9db83a247f635990b2405409bc2fdb3e5302f0a42dc08812ba1aa7612',
  'js/data/s07.js': '2bd65b66afe28fd1d9bdaa867e2e77c010f0842fa9b9accc97f61f792e8f5de2',
  'js/data/s08.js': '09a8e0f48b4a91c9da7626ac74b3a464e1094919544c4c721e2b6049e3aaacdd',
  'js/data/scenes.js': '952362b62c9f0ac781d778b1813309c1746d3a8ba98665e62dcbe7fe9f646be4',
  'js/data/schule.js': '5dc787e2f6312dd4bdfd46baece9cc95f6fd5d5c698494058bd43b901c485a40',
  'js/db.js': 'e82e6b3f9682907b0aec76320780b0fcebe7b72be53bc2f108be68df8df4380c',
  'js/llm.js': '391b24593397c12302a4a76985b5e900325aa513c8f6a5bd1233f9e24d7939b7',
  'js/speak.js': 'a8c801bc65be669115ab92b37f7d4d0998d27613c1b2d157050d7f15eca9428f',
  'js/trainer.js': '92dbd0bc2b26714b3c03e4cc6c1ace99cafbf4115f829dbc52b25990279a1586',
  'js/views.js': '3b90203423a56288b47f702a017473b4826344c12334efed160b43400d724759',
  'js/voice.js': 'bde932e6376061270ab352540af1b50fc35aa45d89af3d9f1bb84d58a01e83a6',
  'js/voicein.js': '2733e6344ff13ef0f7212580ebbf5d68d6612c851cf223d36b3ae1ac146418c3',
  'manifest.webmanifest': '26a66183c0396cdff34a413432568976fe3def9a59a6863bf58b1a9e25a99ccd',
};
const CACHE = PREFIX + VERSION;

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function load(cache, file) {
  const r = await fetch(new Request(file, { cache: 'no-store' }));
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  const body = await r.clone().arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256', body)) !== FILES[file]) throw new Error(`${file}: пришла другая версия`); // сайт ещё раздаёт старый файл — установка повторится позже
  await cache.put(file, r);
  if (file === 'index.html') await cache.put('./', new Response(body, { headers: r.headers }));
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const tmp = CACHE + '-neu';
  await caches.delete(tmp);
  const cache = await caches.open(tmp);
  try { await Promise.all(Object.keys(FILES).map(f => load(cache, f))); } catch (err) { await caches.delete(tmp); throw err; }
  // всё сошлось: набор переезжает в рабочий кеш целиком
  const live = await caches.open(CACHE);
  for (const req of await cache.keys()) await live.put(req, await cache.match(req));
  await caches.delete(tmp);
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = url.search ? null : await c.match(e.request.mode === 'navigate' ? './' : e.request);
    if (hit) return hit;
    try { return await fetch(e.request); } catch { return (e.request.mode === 'navigate' && await c.match('./')) || Response.error(); }
  }));
});
