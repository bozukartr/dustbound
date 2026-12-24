'use strict';
/* Web güncellemesi (sw.js, js/pwa.js): oyun hep tek sürümün dosyalarından açılır, yeni sürüm bütün inince geçilir, internetsiz açılır;
   sesler saklanır (internetsiz ve parça parça da verilir, yeni sürümde değişmeyen ses yeniden inmez); ana ekrana ekleme düğmesi */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
module.exports = {
  name: 'Web güncellemesi (servis çalışanı)',
  timeout: 200000,
  async run(t) {
    // yayın sunucusu: V.html ve V.js dosyaların sürümü (yarım yayın ayrı ayrı değiştirilerek canlandırılır), V.down kapalı
    const V = { html: '1', js: '1', down: false, fail: '' }, hits = [];
    const srv = http.createServer((q, a) => {
      const f = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'index.html'; hits.push(q.method === 'HEAD' ? 'HEAD ' + f : f);
      if (V.down) { q.socket.destroy(); return; }
      if (f === V.fail) { a.writeHead(503); a.end(); return; }
      fs.readFile(path.join(ROOT, f), (e, d) => {
        if (e) { a.writeHead(404); a.end(); return; }
        const v = f === 'index.html' ? V.html : V.js;
        if (f === 'index.html') d = Buffer.from(String(d).replace('<html lang="en">', `<html lang="en" data-v="${v}">`));
        if (f === 'js/data.js') d = Buffer.concat([d, Buffer.from(`\nwindow.__v = '${v}';`)]);
        const et = `"${f === 'index.html' || f === 'js/data.js' ? v : 'x'}-${d.length}"`;
        if (q.headers['if-none-match'] === et) { a.writeHead(304, { ETag: et, 'Cache-Control': 'max-age=600' }); a.end(); return; }
        a.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Content-Length': d.length, ETag: et, 'Cache-Control': 'max-age=600' }); a.end(d);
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
        const w = await p.evaluate(async () => { G.render = () => {}; const w = await FixedWorld.load(); return w.buildings.length; }); t.ok(w > 200, 'harita', w);
        const ic = await p.evaluate(async () => { const L = []; for (const im of Icons.sheets) { await im.decode().catch(() => {}); L.push(im.naturalWidth > 0); } return [...L, Icons.artOn]; }); t.eq(ic, [true, true, true], 'eşya görselleri internetsiz'); V.down = false;
      });
      const SESLER = ['audio/menu-theme.mp3', 'audio/sfx/' + fs.readdirSync(path.join(ROOT, 'audio', 'sfx')).filter(f => f.endsWith('.ogg'))[0]];
      const iste = (f, range) => p.evaluate(async ([f, g]) => { const r = await fetch(f, g ? { headers: { range: g } } : {}); return [r.status, (await r.arrayBuffer()).byteLength, r.headers.get('content-range')]; }, [f, range]);
      const boy = SESLER.map(f => fs.statSync(path.join(ROOT, f)).size);
      await t.step('uygulamada sesler arka planda iner; internetsiz de çalar, müzik parça parça verilir', async () => {
        const n = await p.evaluate((L) => new Promise(async (r) => { navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.feSes !== undefined) r(e.data.feSes); }); (await navigator.serviceWorker.ready).active.postMessage({ ses: L }); }), SESLER); t.eq(n, 2, 'ikisi de indi');
        V.down = true; const a = await iste(SESLER[1]), b = await iste(SESLER[0], 'bytes=100-199'), c = await iste(SESLER[0], 'bytes=-50'); V.down = false;
        t.eq(a.slice(0, 2), [200, boy[1]], 'efekt'); t.eq(b, [206, 100, `bytes 100-199/${boy[0]}`], 'müziğin parçası'); t.eq(c, [206, 50, `bytes ${boy[0] - 50}-${boy[0] - 1}/${boy[0]}`], 'sonundan');
      });
      await t.step('ana ekrana ekleme: tarayıcı izin verince menüde düğme; dokununca tarayıcının penceresi, eklenince düğme gider; iPhone\'da yolu anlatılır', async () => {
        const r = await p.evaluate(async () => {
          const o = {}, dug = () => !!document.getElementById('mm-app'); o.once = dug(); let sor = 0; const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { sor++; }; e.userChoice = Promise.resolve({ outcome: 'accepted' });
          window.dispatchEvent(e); o.sonra = dug(); o.kendi = e.defaultPrevented; document.getElementById('mm-app').click(); await 0; window.dispatchEvent(new Event('appinstalled')); o.sor = sor; o.bitti = dug(); Pwa.show(); o.yok = dug();
          Pwa.installed = false; Pwa.ios = true; const av = Touch.avail; Touch.avail = true; Pwa.show(); o.ios = dug(); document.getElementById('mm-app').click(); o.yol = /Paylaş/.test(UI.top().el.textContent); UI.pop(); Touch.avail = av; Pwa.ios = false; const b = document.getElementById('mm-app'); if (b) b.remove(); return o;
        });
        t.eq(r, { once: false, sonra: true, kendi: true, sor: 1, bitti: false, yok: false, ios: true, yol: true }, 'akış');
        const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'manifest.webmanifest'), 'utf8')); for (const x of [...m.icons, ...m.screenshots]) t.ok(fs.existsSync(path.join(ROOT, 'web', x.src)), 'uygulama bilgisindeki resim', x.src);
        t.ok(m.icons.some(x => x.purpose === 'maskable') && m.start_url && m.display === 'fullscreen', 'kurulabilir');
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
      await t.step('yeni sürümde değişmeyen ses yeniden inmez; internetsizken eski sürümün sesi de çalar', async () => {
        V.down = true; t.eq((await iste(SESLER[1])).slice(0, 2), [200, boy[1]], 'internetsiz'); V.down = false;
        hits.length = 0; t.eq((await iste(SESLER[1])).slice(0, 2), [200, boy[1]], 'internetli'); t.eq(hits.filter(h => h.endsWith(SESLER[1])), ['HEAD ' + SESLER[1]], 'yalnız boyu soruldu');
        hits.length = 0; await iste(SESLER[1]); t.eq(hits.length, 0, 'sonra hiç sorulmaz');
      });
      await t.step('kayıt güncellemeden etkilenmez; ses ve video takıma girmez', async () => {
        const r = await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find(k => k.startsWith('fe-core-'))); const L = (await c.keys()).map(q => new URL(q.url).pathname); return { n: L.length, media: L.filter(x => /\.(ogg|mp3|mp4)$/.test(x)).length, font: L.some(x => /woff2$/.test(x)), sw: L.some(x => /sw\.js$/.test(x)) }; });
        t.ok(r.n > 90 && !r.media && r.font && !r.sw, 'takım içeriği', r);
      });
    } finally { srv.close(); }
  },
};
