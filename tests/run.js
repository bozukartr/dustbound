#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END — test çalıştırıcı
     npm test                    → bütün testler
     npm test -- carry law       → adında "carry" ya da "law" geçen dosyalar
     npm test -- --jobs 2        → aynı anda en fazla 2 dosya
     npm test -- --headed        → tarayıcıyı görünür aç
     npm test -- --list          → test dosyalarını listele
   Her test dosyası tests/e2e/*.test.js altında durur ve şunu dışa aktarır:
     { name, timeout?, async run(t) }
   t: page(), newGame(), step(), ok(), eq(), near(), sleep()
   Oyun sayfası bağımlılıksız küçük bir statik sunucudan açılır.
   Başarısız adımların ekran görüntüleri tests/output/ altına yazılır.
   Sayfadaki yakalanmamış hatalar ve konsola yazılan hatalar (console.error) dosyayı başarısız sayar.
   ========================================================== */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { loadPlaywright, AssertionError, sleep, pageHelpers } = require('./lib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'output');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm' };

/* ---------------- argümanlar ---------------- */
const argv = process.argv.slice(2);
const opt = { jobs: Math.max(1, Math.min(3, Math.floor(os.cpus().length / 2))), headed: false, list: false, filters: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--jobs' || a === '-j') opt.jobs = Math.max(1, +argv[++i] || 1);
  else if (a === '--headed') opt.headed = true;
  else if (a === '--list') opt.list = true;
  else opt.filters.push(a.toLowerCase());
}

const RETIRED = ['story', 'story_outlaw', 'story_rail', 'story_trapper', 'story_immigrant', 'story_sully2', 'raid', 'hunt', 'chores', 'mentor', 'talkskip', 'questguide', 'backgrounds', 'opening', 'cinema', 'cineactors', 'drunk', 'worldcache'];

/* ---------------- statik sunucu ---------------- */
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

/* ---------------- bir test dosyasını çalıştır ---------------- */
async function runFile(file, browser, url) {
  const mod = require(file);
  const base = path.basename(file, '.test.js');
  const res = { file: base, name: mod.name || base, steps: [], errors: [], t0: Date.now() };
  const contexts = [];
  const pageErrors = new Map();
  const t = {
    url,
    sleep,
    /* Yeni tarayıcı bağlamı: temiz localStorage, varsayılan Türkçe */
    async page(o = {}) {
      // dpr: ekranın piksel yoğunluğu (ör. 4K'da 2); touch: dokunmatik telefon (dokunma olayları, mobil görünüm alanı)
      const ctx = await browser.newContext({ locale: o.locale || 'tr-TR', viewport: o.viewport || { width: 1280, height: 720 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.touch, isMobile: !!o.touch });
      contexts.push(ctx);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => { const k = e.message; if (!pageErrors.has(k)) pageErrors.set(k, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
      // oyunun kendisinin yakalayıp konsola yazdığı hatalar da (ana döngü, ekran kararması) sayfa hatasıdır; testin bilerek
      // kestiği ya da geciktirdiği isteklerin yükleme hataları sayılmaz
      p.on('console', (m) => {
        if (m.type() !== 'error') return;
        const L = m.text().split('\n'), k = L[0];
        if (/^Failed to load resource|net::ERR_/.test(k) || pageErrors.has(k)) return;
        pageErrors.set(k, ['console.error', ...L.slice(1, 3).map(x => x.trim())].join(' | '));
      });
      // Paralel sayfalar birbirinin odağını çalar; oyun odak kaybında duraklatma menüsünü
      // açtığı için testlerde pencere "blur" olayı yok sayılır.
      await p.addInitScript(() => { window.addEventListener('blur', (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true); });
      // ekran kartı olmayan makinede testler hızlı koşsun diye eski 2B çizim (oyunda yoktur, js/view3d.js T2D); real3D: oyunun kendi yolu
      if (!o.real3D) await p.addInitScript(() => { window.__test2D = true; });
      // hoş geldin rehberi yalnızca onu sınayan testte açılır
      if (!o.guide) await p.addInitScript(() => { window.__testNoGuide = true; });
      // hikâyeli başlangıç ve sinematikleri yalnızca onları sınayan testler açar
      if (!o.story) await p.addInitScript(() => { window.__testNoStory = true; });
      if (!o.cine) await p.addInitScript(() => { window.__testNoCine = true; });
      if (!o.intro) await p.addInitScript(() => { window.__testNoIntro = true; });
      // ses örneklerini yalnızca ses testi yükler (öbür testler prosedürel sesle hızlı kalır)
      if (!o.sfx) await p.addInitScript(() => { window.__testNoSfx = true; });
      if (!o.ink) await p.addInitScript(() => { window.__testNoInk = true; });   // defterdeki mürekkep portre (yazılım çiziciyle yavaş)
      if (o.init) await p.addInitScript(o.init);
      if (o.before) await o.before(p);   // ör. ağ isteklerini geciktirme (page.route)
      await p.goto(url + (o.path || 'index.html'));   // path: başka bir sayfa (ör. demo paketi)
      // wait: false → menüyü bekleme (açılış videosu testi)
      await p.waitForFunction((w) => typeof G !== 'undefined' && (!w || G.state === 'menu'), o.wait !== false, { timeout: 30000 });
      // yeni açılan pencere doğduğu kare ve sonrakinde tuş almaz (onu açan tuş aynı anda seçim yapmasın): yük altında bu iki
      // kare uzun sürer, testin ilk basışı yutulmasın diye ana menü onları geçene kadar beklenir
      if (o.wait !== false) await p.waitForFunction(() => { const m = UI.top(); return !m || UI.frame - m.born >= 2; }, null, { timeout: 30000 }).catch(() => {});
      return p;
    },
    /* Ana menüden yeni hayat başlat (karakter ekranında varsayılanlarla) */
    async newGame(o = {}) {
      const p = o.page || await t.page(o);
      await sleep(300);
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => !!document.querySelector('#cr-go'), null, { timeout: 30000 }).catch(() => {});
      await sleep(200);
      // karakter ekranı adım adım: her bölümde İleri, sonunda Hayata Başla
      await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
      // dünya üretimi yazılımla çizen tarayıcıda uzun sürer; aynı anda dört tarayıcı üretirken 150 sn'yi aşabilir
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 300000 });
      await sleep(600);
      await p.evaluate(pageHelpers);
      await p.evaluate(() => { UI.el.help.classList.add('hidden'); });
      return p;
    },
    /* Oyun başladıktan sonra sayfa içi yardımcıları (TH) ekle */
    async helpers(p) { await p.evaluate(pageHelpers); },
    async step(name, fn, { page } = {}) {
      const s0 = Date.now();
      try {
        await fn();
        res.steps.push({ name, ok: true, ms: Date.now() - s0 });
      } catch (e) {
        const msg = e instanceof AssertionError ? e.message : (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : String(e));
        res.steps.push({ name, ok: false, ms: Date.now() - s0, msg });
        const pg = page || t.lastPage;
        if (pg) { try { fs.mkdirSync(OUT, { recursive: true }); await pg.screenshot({ path: path.join(OUT, `${base}-${res.steps.length}.png`) }); } catch (x) {} }
      }
    },
    ok(cond, msg, detail) { if (!cond) throw new AssertionError(msg + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')); },
    eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new AssertionError(`${msg}: beklenen ${JSON.stringify(b)}, gelen ${JSON.stringify(a)}`); },
    near(a, b, tol, msg) { if (!(Math.abs(a - b) <= tol)) throw new AssertionError(`${msg}: beklenen ${b}±${tol}, gelen ${a}`); },
  };
  // son açılan sayfayı hata ekran görüntüsü için hatırla
  const origPage = t.page;
  t.page = async (o) => { const p = await origPage(o); t.lastPage = p; return p; };
  const timeout = mod.timeout || 240000;
  let timer;
  try {
    await Promise.race([
      mod.run(t),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`zaman aşımı (${timeout / 1000} sn)`)), timeout); }),
    ]);
  } catch (e) {
    res.steps.push({ name: 'dosya', ok: false, ms: 0, msg: e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : String(e) });
  } finally { clearTimeout(timer); }
  for (const [k, st] of pageErrors) res.errors.push(k + (st ? '\n        ' + st : ''));
  for (const c of contexts) { try { await c.close(); } catch (e) {} }
  res.ms = Date.now() - res.t0;
  return res;
}

/* ---------------- rapor ---------------- */
function report(r) {
  const failed = r.steps.filter(s => !s.ok).length + (r.errors.length ? 1 : 0);
  const lines = [`${failed ? '\x1b[31m✗' : '\x1b[32m✓'}\x1b[0m ${r.file} — ${r.name} \x1b[2m(${(r.ms / 1000).toFixed(1)} sn)\x1b[0m`];
  for (const s of r.steps) lines.push(`    ${s.ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m'} ${s.name} \x1b[2m${(s.ms / 1000).toFixed(1)} sn\x1b[0m${s.ok ? '' : '\n      \x1b[31m' + s.msg + '\x1b[0m'}`);
  if (r.errors.length) lines.push(`    \x1b[31m✗ sayfa hataları (${r.errors.length}):\n      ${r.errors.join('\n      ')}\x1b[0m`);
  console.log(lines.join('\n'));
  return failed;
}

(async () => {
  let files = fs.readdirSync(path.join(__dirname, 'e2e')).filter(f => f.endsWith('.test.js')).sort();
  // eski hikâyelerin (js/quests.js, js/story_*.js, js/storycine.js, js/opencine.js) testleri: o dosyalar artık oyuna yüklenmez
  const old = files.filter(f => RETIRED.includes(f.replace('.test.js', ''))); files = files.filter(f => !old.includes(f));
  if (old.length && !opt.filters.length) console.log(`(eski hikâyelerin ${old.length} testi atlanır: ${RETIRED.join(', ')})`);
  // depo dışındaki bir deneme dosyası yoluyla da çalıştırılabilir (tests/e2e'ye geçici dosya koymadan)
  const probes = process.argv.slice(2).filter(a => a.endsWith('.test.js') && path.isAbsolute(a) && fs.existsSync(a));
  if (opt.filters.length) files = files.filter(f => opt.filters.some(q => f.toLowerCase().includes(q)));
  if (probes.length) files = probes;
  if (opt.list) { for (const f of files) console.log(f, '—', require(path.join(__dirname, 'e2e', f)).name); return; }
  if (!files.length) { console.log('Eşleşen test yok.'); process.exit(1); }
  const { chromium } = loadPlaywright();
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}/`;
  // sesli videoyu kullanıcı etkileşimi olmadan oynatmaya izin ver: açılış videosu testleri tarayıcının otomatik oynatma
  // kuralına (bazen engeller, bazen bırakır) takılmasın; engel yolu (bir tuşa bas ekranı) kendi adımında ayrıca sınanır
  const browser = await chromium.launch({ headless: !opt.headed, args: ['--autoplay-policy=no-user-gesture-required'] });
  console.log(`\x1b[1mFrontier's End testleri\x1b[0m — ${files.length} dosya, aynı anda ${opt.jobs}\n`);
  const t0 = Date.now();
  const queue = files.map(f => (path.isAbsolute(f) ? f : path.join(__dirname, 'e2e', f)));
  const results = [];
  let failed = 0;
  await Promise.all(Array.from({ length: Math.min(opt.jobs, queue.length) }, async () => {
    while (queue.length) {
      const f = queue.shift();
      const r = await runFile(f, browser, url);
      results.push(r);
      failed += report(r) ? 1 : 0;
    }
  }));
  await browser.close();
  srv.close();
  const steps = results.reduce((a, r) => a + r.steps.length, 0), bad = results.reduce((a, r) => a + r.steps.filter(s => !s.ok).length + (r.errors.length ? 1 : 0), 0);
  console.log(`\n${failed ? '\x1b[31m' : '\x1b[32m'}${results.length - failed}/${results.length} dosya, ${steps - bad}/${steps} adım başarılı\x1b[0m — ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
  if (failed) console.log(`Başarısız adımların ekran görüntüleri: ${path.relative(process.cwd(), OUT)}/`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
