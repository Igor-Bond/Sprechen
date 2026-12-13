// Собирает список файлов приложения с отпечатками (SHA-256) и записывает его в sw.js вместе с номером версии.
// Запускать перед каждой публикацией: node tools/make-sw.mjs. Проверка без записи: node tools/make-sw.mjs --check
// Отпечаток считается по тому, что отдаёт сайт: у текстовых файлов переводы строк всегда LF (так они лежат в репозитории).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = /\.(js|mjs|css|html|json|webmanifest|svg|txt|md)$/;
const walk = dir => readdirSync(join(root, dir || '.'), { withFileTypes: true }).flatMap(e => { const p = dir ? `${dir}/${e.name}` : e.name; return e.isDirectory() ? walk(p) : [p]; });
const files = walk('').filter(f => !/^(sw\.js|serve\.mjs|tools\/|README|\.)/.test(f)).sort();
const sha = f => { let b = readFileSync(join(root, f)); if (TEXT.test(f)) b = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'); return createHash('sha256').update(b).digest('hex'); };
const map = Object.fromEntries(files.map(f => [f, sha(f)]));
const version = createHash('sha256').update(JSON.stringify(map)).digest('hex').slice(0, 10);

const path = join(root, 'sw.js'), src = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const out = src.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`).replace(/const FILES = \{[\s\S]*?\n\};/, `const FILES = {\n${files.map(f => `  '${f}': '${map[f]}',`).join('\n')}\n};`);
if (!/const VERSION = '/.test(out) || !/const FILES = \{/.test(out)) { console.error('В sw.js не найдены VERSION и FILES'); process.exit(1); }
if (process.argv.includes('--check')) {
  if (out !== src) { console.error('sw.js устарел: запустите node tools/make-sw.mjs'); process.exit(1); }
  console.log(`Офлайн-кеш в порядке: файлов ${files.length}, версия ${version}`);
} else {
  if (out !== src) writeFileSync(path, out);
  console.log(`${out !== src ? 'sw.js обновлён' : 'sw.js без изменений'}: файлов ${files.length}, версия ${version}`);
}
