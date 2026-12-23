'use strict';
/* Web güncellemesi (sw.js, js/pwa.js): oyun hep tek sürümün dosyalarından açılır, yeni sürüm bütün inince geçilir, internetsiz açılır */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
module.exports = {
  name: 'Web güncellemesi (servis çalışanı)',
  timeout: 200000,
  async run(t) {
    // yayın sunucusu: V.html ve V.js dosyaların sürümü (yarım yayın ayrı ayrı değiştirilerek canlandırılır), V.down kapalı
    const V = { html: '1', js: '1', down: false, fail: '' }, hits = [];
    const srv = http.createServer((q, a) => {
      const f = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'index.html'; hits.push(f);
      if (V.down) { q.socket.destroy(); return; }
      if (f === V.fail) { a.writeHead(503); a.end(); return; }
      fs.readFile(path.join(ROOT, f), (e, d) => {
        if (e) { a.writeHead(404); a.end(); return; }
        const v = f === 'index.html' ? V.html : V.js;
        if (f === 'index.html') d = Buffer.from(String(d).replace('<html lang="en">', `<html lang="en" data-v="${v}">`));
        if (f === 'js/data.js') d = Buffer.concat([d, Buffer.from(`\nwindow.__v = '${v}';`)]);
        const et = `"${f === 'index.html' || f === 'js/data.js' ? v : 'x'}-${d.length}"`;
        if (q.headers['if-none-match'] === et) { a.writeHead(304, { ETag: et, 'Cache-Control': 'max-age=600' }); a.end(); return; }
        a.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', ETag: et, 'Cache-Control': 'max-age=600' }); a.end(d);
      });
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    try {
      const p = await t.page({ path: '', init: () => { window.__testSw = true; } }).then(async (q) => { await q.goto(`http://127.0.0.1:${srv.address().port}/`); await q.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu'); return q; });
      const ver = () => p.evaluate(() => document.documentElement.dataset.v + '/' + window.__v);
      const load = async () => { await p.reload(); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 30000 }); };
      const check = () => p.evaluate(async () => { Pwa.last = null; Pwa._try = 9; Pwa.check(true); for (let i = 0; i < 400 && !Pwa.last; i++) await new Promise(r => setTimeout(r, 50)); return Pwa.last; });
      const sets = () => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('fe-core-')).length);
      await t.step('ilk açılıştan sonra oyun internetsiz de açılır, dünya haritası dahil', async () => {
        await p.waitForFunction(() => Pwa.last === 'guncel', null, { timeout: 60000 }); t.eq(await sets(), 1, 'tek takım');
        V.down = true; await load(); t.eq(await ver(), '1/1', 'sürüm');
        const w = await p.evaluate(async () => { G.render = () => {}; const w = await FixedWorld.load(); return w.buildings.length; }); t.ok(w > 200, 'harita', w); V.down = false;
      });
      await t.step('yarım yayın (bir dosya eksik) kullanılmaz, oyun eski sürümle bütün kalır', async () => {
        V.html = V.js = '2'; V.fail = 'js/world.js'; t.eq(await check(), 'hata', 'takım tamamlanmadı');
        await load(); t.eq(await ver(), '1/1', 'dosyalar karışmaz'); V.fail = ''; t.eq(await sets(), 1, 'yarım takım kalmaz');
      });
      await t.step('yeni sürüm bütün inince menüde düğme belirir; açık oyun değişmez, yenileyince geçilir', async () => {
        t.eq(await check(), 'hazir', 'indi'); t.eq(await ver(), '1/1', 'açık oyun eski sürümde');
        t.ok(/Yeni sürüm hazır/.test(await p.evaluate(() => document.getElementById('mm-new').textContent)), 'düğme');
        t.ok(await p.evaluate(async () => !(await (await fetch('js/data.js')).text()).includes("window.__v = '2'")), 'açık pencere kendi takımından okur');
        await Promise.all([p.waitForNavigation(), p.evaluate(() => { document.getElementById('mm-new').click(); })]); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 30000 });
        t.eq(await ver(), '2/2', 'yeni sürüm'); t.ok(await p.evaluate(() => !document.getElementById('mm-new')), 'düğme gitti');
        t.eq(await check(), 'guncel', 'başka yayın yok'); t.eq(await sets(), 1, 'eski takım silindi');
      });
      await t.step('kayıt güncellemeden etkilenmez; ses ve video takıma girmez', async () => {
        const r = await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('fe-core-'))); const L = (await c.keys()).map(q => new URL(q.url).pathname); return { n: L.length, media: L.filter(x => /\.(ogg|mp3|mp4)$/.test(x)).length, font: L.some(x => /woff2$/.test(x)), sw: L.some(x => /sw\.js$/.test(x)) }; });
        t.ok(r.n > 90 && !r.media && r.font && !r.sw, 'takım içeriği', r);
      });
    } finally { srv.close(); }
  },
};
