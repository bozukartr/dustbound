#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END — web sürümü (Firebase Hosting)
   Tam oyunun tarayıcıda çalışan dosyalarını dist-web/ klasörüne toplar; firebase.json bu klasörü yayınlar.
     npm run build:web          (yalnızca klasörü kurar)
     npm run deploy:web         (kurar ve Firebase Hosting'e yayınlar; önce bir kez: npx firebase-tools@latest login)
   Pakete girmeyenler: geliştirme araçları ve testler, masaüstü/Steam dosyaları, demo katmanları, seslendirme
   senaryoları (audio/vo/*.csv, lines.json: oyun çalışırken okunmaz). Kod küçültülmez (tam oyun).
   ========================================================== */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist-web');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const it of ['index.html', 'css', 'js', 'lang', 'audio', 'fonts', 'img', 'video', 'web', 'sw.js', 'LICENSE']) if (fs.existsSync(path.join(ROOT, it))) fs.cpSync(path.join(ROOT, it), path.join(OUT, it), { recursive: true });
const VO = path.join(OUT, 'audio', 'vo');
for (const f of fs.readdirSync(VO)) if (f.endsWith('.csv') || f === 'lines.json') fs.rmSync(path.join(VO, f));
// boyut özeti
let n = 0, b = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; b += fs.statSync(p).size; } } };
walk(OUT);
console.log(`dist-web: ${n} dosya, ${(b / 1048576).toFixed(1)} MB`);
