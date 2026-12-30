'use strict';
/* ==========================================================
   FRONTIER'S END — hata günlüğü ve çökme sonrası toparlanma

   Oyun sayfasının hataları ve çökmeleri kullanıcı klasöründe logs/error.log dosyasına yazılır (Windows:
   %APPDATA%/Frontier's End/logs). Oyuncu hata bildirirken bu dosyayı ekleyebilir; hiçbir yere kendiliğinden gönderilmez.
   Sayfa çökerse (ekran kartı sürücüsü, bellek) oyun yeniden açılır: son otomatik kayıt durur. Arka arkaya çökerse
   sonsuz döngüye girmez, dosyanın yerini söyleyip kapanır.
   ========================================================== */
const path = require('path'), fs = require('fs');
const MAX = 512 * 1024, PER_RUN = 200, RETRY = 2, WINDOW = 60e3;

/* Günlük dosyası: dolunca error.old.log olur. Art arda gelen aynı satır bir kez yazılır, sonra kaç kez yinelendiği */
function logger(dir, head) {
  const file = path.join(dir, 'error.log');
  let n = 0, last = '', rep = 0, open = false;
  const put = (s) => { try { fs.appendFileSync(file, s + '\n'); } catch (e) {} };
  const flush = () => { if (rep) put(`  (×${rep + 1})`); rep = 0; };
  return {
    file,
    write(kind, text) {
      const s = `${kind}: ${String(text).slice(0, 2000)}`;
      if (s === last) { rep++; return; }
      flush(); last = s;
      if (n++ >= PER_RUN) return;
      if (!open) {
        open = true;
        try { fs.mkdirSync(dir, { recursive: true }); if (fs.existsSync(file) && fs.statSync(file).size > MAX) fs.renameSync(file, path.join(dir, 'error.old.log')); } catch (e) {}
        put(`\n== ${new Date().toISOString()} · ${head}`);
      }
      put(`${new Date().toISOString().slice(11, 19)} ${s}`);
    },
    flush,
  };
}
/* Çöken sayfa yeniden açılsın mı: bir dakikada en çok RETRY kez */
function retry() { const at = []; return (now) => { while (at.length && now - at[0] > WINDOW) at.shift(); if (at.length >= RETRY) return false; at.push(now); return true; }; }

function attach({ app, win, log, dialog, closing }) {
  const again = retry();
  win.webContents.on('console-message', (e, level, message, line, src) => {
    const lv = e && e.level !== undefined ? e.level : level; if (lv !== 'error' && lv !== 3) return;
    const at = e && e.sourceId !== undefined ? [e.sourceId, e.lineNumber] : [src, line];
    log.write('sayfa', `${e && e.message !== undefined ? e.message : message} (${String(at[0] || '').split('/').slice(-2).join('/')}:${at[1]})`);
  });
  win.webContents.on('unresponsive', () => log.write('donma', 'sayfa cevap vermiyor'));
  win.webContents.on('render-process-gone', (e, d) => {
    if (closing() || !d || d.reason === 'clean-exit') return;
    log.write('çökme', `${d.reason} (${d.exitCode})`);
    if (again(Date.now())) { if (!win.isDestroyed()) win.webContents.reload(); return; }
    const tr = /^tr/i.test(app.getLocale()); log.flush();
    dialog.showErrorBox("Frontier's End", (tr ? 'Oyun arka arkaya çöktü ve kapatılıyor. Son kaydın duruyor.\n\nHata dosyası:\n' : 'The game crashed repeatedly and will close. Your last save is safe.\n\nError log:\n') + log.file);
    app.exit(1);
  });
}
module.exports = { logger, retry, attach, MAX };
