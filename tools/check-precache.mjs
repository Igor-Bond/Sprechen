// Сверяет sw.js с файлами приложения: список и отпечатки должны быть свежими (их пишет tools/make-sw.mjs). node tools/check-precache.mjs
process.argv.push('--check');
await import('./make-sw.mjs');
