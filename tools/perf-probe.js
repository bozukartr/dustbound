#!/usr/bin/env node
'use strict';
/* ==========================================================
   FRONTIER'S END — kare süresi ölçümü (performans sondası)

     npm run perf -- fly                  → 3B'de uzun yol (25 sn)
     npm run perf -- town --gfx 1         → Klasik çizimde kasabada yürüyüş
     npm run perf -- menu --nogl --prof   → ana menünün sahnesi (kişi, yüklü at, gök); --saat H günün saati, --trace boyama işi
     npm run perf -- city --wrap          → en kalabalık şehir, yöntem başına öz süre
     npm run perf -- crowd                → şehir merkezinde 30 ek kasabalıyla sabit kamera
     npm run perf -- fight --nogl --prof  → şehirde çatışma: kalabalık, on iki haydut, dinamit; yalnız oyunun kendi işi
     npm run perf -- fly --trace          → Chrome izleme kaydı: GC ve uzun kareler
     npm run perf -- town --heap          → bellek ayırma yerleri (çöpe gidenler dahil)

   Senaryolar: town (kasabada yürüyüş), ride (atla dörtnal), fly (oyuncu dörtnal hızında düz
   çizgide taşınır: sahne akışı, keşif), city (en kalabalık şehir), entertown (uzaktan bir
   kasabaya girip merkezine gitme: yeni kasabalı ağları), fight (en ağır an: 24 kasabalı kaçışır, 12 haydut ateş eder,
   üç saniyede bir dinamit patlar).

   Seçenekler: --gfx 0|1|2 (Melez, Klasik, 3B; varsayılan 2), --secs N, --w/--h (görünüm),
   --hyres 0|1 (3B/Melez çözünürlüğü), --wrap, --trace, --heap, --thr ms (uzun kare eşiği),
   --mobile (dokunmatik telefon: ilk açılıştaki telefon ayarları, görünüm 844×390), --cpu N (işlemci N kat yavaş;
   telefonda 4-6 gerçekçi), --set ad=değer,... (ayarları ölçümden önce değiştir: ör. shadows=0,smooth=0),
   --nogl (çizim çağrıları sayılır ama yapılmaz: ekran kartının işi ölçüme girmez, geriye oyunun JS süresi kalır),
   --dom (sayfa öğelerinin kare başına değişme sayısı), --calls (WebGL ve 2D tuval çağrıları, ada göre),
   --prof (V8 işlemci profili: işlev başına öz ve kapsayan süre, dosya:satır; 3B'nin iç işlevleri de görünür; --top N satır).

   Bu makinede ekran kartı yoksa tarayıcı yazılımla çizer: 3B'de kare süresinin çoğu GL
   beklemesidir, Windows'taki gerçek FPS'i göstermez. Oyunun kendi işi (simülasyon, sahne
   akışı, ağ kurulumu, GC) yine de ölçülür; karşılaştırmalar aynı makinede yapılmalı.
   ========================================================== */
const http = require('http'), fs = require('fs'), path = require('path');
const { loadPlaywright, pageHelpers } = require('../tests/lib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'tests', 'output');
const argv = process.argv.slice(2);
const scen = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'fly';
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const GFX = +opt('gfx', 2), SECS = +opt('secs', 25), THR = +opt('thr', 12);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.mp4': 'video/mp4', '.wav': 'audio/wav' };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const r1 = (v) => Math.round(v * 10) / 10;
const q = (a, x) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * x))] : 0);

/* Statik sunucu. COOP/COEP: sayfa "cross-origin isolated" olur, performance.now() 5 µs çözünürlükte */
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.normalize(path.join(ROOT, p));
      if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

/* Sayfa içi: G.frame sarılır, her karenin JS süresi ve 3B sahne akışının o kareki kurulum süresi kaydedilir.
   wrap: oyunun nesnelerindeki yöntemler de sarılır, karede yöntem başına öz süre (çağırdıkları hariç) */
function instrument(wrap, thr) {
  const now = performance.now.bind(performance), stack = [];
  let cur = new Map();
  const tot = new Map();
  const P = window.__perf = { frames: [], stream: [], spikes: [], tot, iso: self.crossOriginIsolated };
  if (wrap) {
    const one = (obj, key, name) => {
      const d = Object.getOwnPropertyDescriptor(obj, key);
      if (!d || typeof d.value !== 'function' || d.value.__w || /^class /.test(Function.prototype.toString.call(d.value))) return;
      const f = d.value;
      const w = function () {
        const t0 = now(); stack.push(0);
        try { return f.apply(this, arguments); }
        finally { const t = now() - t0, ch = stack.pop(); cur.set(name, (cur.get(name) || 0) + t - ch); if (stack.length) stack[stack.length - 1] += t; }
      };
      w.__w = true;
      try { obj[key] = w; } catch (e) {}
    };
    const all = (obj, label) => { if (obj) for (const k of Object.getOwnPropertyNames(obj)) if (k !== 'constructor' && k !== 'frame') one(obj, k, label + '.' + k); };
    all(G, 'G'); all(UI, 'UI'); all(Object.getPrototypeOf(G.world), 'W');
    for (const [C, n] of [[typeof Player !== 'undefined' && Player, 'Player'], [typeof NPC !== 'undefined' && NPC, 'NPC'], [typeof Horse !== 'undefined' && Horse, 'Horse'], [typeof Animal !== 'undefined' && Animal, 'Animal'], [typeof Wagon !== 'undefined' && Wagon, 'Wagon'], [typeof Ent !== 'undefined' && Ent, 'Ent']]) if (C) all(C.prototype, n);
    for (const n of ['FX', 'Juice', 'Antics', 'Nav', 'TownPath', 'Audio_', 'InteractMarks', 'Bubbles', 'AwareMarks', 'HY', 'Input']) { try { const o = (0, eval)(n); if (o && typeof o === 'object') all(o, n); } catch (e) {} }
  }
  const orig = G.frame;
  G.frame = function (ts) {
    const t0 = now();
    cur = new Map(); stack.length = 0;
    orig.call(this, ts);
    const ms = now() - t0;
    P.frames.push([ts, ms]);
    if (typeof D3 !== 'undefined' && D3.stream && D3.stream.stats && D3.on3D && D3.on3D()) {
      const p = this.player; let near = 0;
      for (const j of D3.stream.jobs.values()) if (!j.ready && Math.abs(j.x - p.x) < 260 && Math.abs(j.y - p.y) < 200) near++;
      P.stream.push([D3.stream.stats.ms || 0, D3.stream.stats.built || 0, near, D3.renderer ? D3.renderer.stats.draws : 0]);
    }
    if (wrap) {
      for (const [k, v] of cur) tot.set(k, (tot.get(k) || 0) + v);
      if (ms > thr) P.spikes.push({ ts, ms, top: [...cur].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => k + ' ' + v.toFixed(1)) });
    }
  };
}

/* İzleme kaydı: ana iş parçacığındaki GC olayları ve en uzun kareler */
function traceSummary(file) {
  const ev = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
  let main = null;
  for (const e of ev) if (e.name === 'thread_name' && e.args && e.args.name === 'CrRendererMain') main = e;
  if (!main) return;
  const on = (e) => e.pid === main.pid && e.tid === main.tid && e.dur;
  const gc = {};
  for (const e of ev) if (on(e) && (e.name === 'MinorGC' || e.name === 'MajorGC')) { const s = gc[e.name] || (gc[e.name] = { n: 0, ms: 0, max: 0 }); s.n++; s.ms += e.dur / 1000; s.max = Math.max(s.max, e.dur / 1000); }
  for (const k in gc) { gc[k].ms = r1(gc[k].ms); gc[k].max = r1(gc[k].max); }
  console.log('GC', JSON.stringify(gc));
  // tarayıcının ana iş parçacığındaki işleri: olay adına göre öz süre (içindeki olaylar hariç)
  const L = ev.filter(e => on(e) && e.ph === 'X').sort((x, y) => x.ts - y.ts || y.dur - x.dur), st = [], own = new Map();
  for (const e of L) { while (st.length && st[st.length - 1].ts + st[st.length - 1].dur <= e.ts) st.pop(); if (st.length) own.set(st[st.length - 1].name, (own.get(st[st.length - 1].name) || 0) - e.dur); own.set(e.name, (own.get(e.name) || 0) + e.dur); st.push(e); }
  const N = ev.filter(e => on(e) && e.name === 'FireAnimationFrame').length || 1;
  console.log('ANA İŞ PARÇACIĞI (kare başına öz süre, ms)', [...own].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => k + ' ' + (v / 1000 / N).toFixed(2)).join(' | '));
}

(async () => {
  const { chromium } = loadPlaywright();
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const MOB = has('mobile');
  const ctx = await browser.newContext({ locale: 'tr-TR', viewport: { width: +opt('w', MOB ? 844 : 960), height: +opt('h', MOB ? 390 : 540) }, hasTouch: MOB, isMobile: MOB });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(({ gfx }) => {
    window.addEventListener('blur', (e) => { if (e.target === window) e.stopImmediatePropagation(); }, true);
    window.__testNoGuide = true; window.__testNoCine = true; window.__testNoIntro = true; window.__testNoStory = true; window.__testSeed = 424242;
    if (gfx === 2) window.__d3Soft = true;   // ekran kartı yoksa da 3B açılsın (yazılımla)
  }, { gfx: GFX });
  const MENU = scen === 'menu';
  if (MENU && has('nogl')) await p.addInitScript(() => { const N = window.__gl = { calls: 0, tris: 0 }, P = WebGL2RenderingContext.prototype; P.drawArrays = (m, f, n) => { N.calls++; N.tris += n / 3; }; });
  await p.goto(url + 'index.html');
  await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu', null, { timeout: 60000 });
  await sleep(800);
  if (MENU) {   // yüklü atıyla varlıklı biri; ekran kartı yoksa da her karede çizilir
    await p.evaluate((h) => { const S = UI.scene; S.face = { look: MenuScene.BLANK, horse: { col: '#8a5a34', mane: '#1a1410', blaze: true }, load: [{ k: 'animal', type: 'deer', male: true }], w: 3, h: 40 }; S.layout(true); S.hour = h; S.skyT = 0; }, +opt('saat', 17.2));
    await p.waitForFunction(() => { const S = UI.scene; if (S.live && S.live.soft) S.live.soft = false; return S.shots > 3; }, null, { timeout: 60000 }); await sleep(2500);
    if (opt('cpu', null)) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +opt('cpu') }); }
  } else {
  // telefonda kare hızı bekçisi ölçüm sırasında seviyeyi değiştirmesin
  await p.evaluate(([gfx, hy]) => { G.settings.gfx = gfx; if (hy !== null) G.settings.hyRes = hy; G.settings.gfxMobile = false; G.saveSettings(); }, [GFX, opt('hyres', null) === null ? null : +opt('hyres')]);
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !!document.querySelector('#cr-go'), null, { timeout: 30000 });
  await sleep(200);
  await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
  const t0 = Date.now();
  await p.waitForFunction(() => G.state === 'play', null, { timeout: 300000 });
  console.log('dünya hazır', ((Date.now() - t0) / 1000).toFixed(1), 'sn');
  await sleep(1500);
  await p.evaluate(pageHelpers);
  await p.evaluate(() => { UI.closeAll(); UI.el.help.classList.add('hidden'); });
  console.log('durum', JSON.stringify(await p.evaluate(() => ({ cizim: ['Melez', 'Klasik', '3B'][G.settings.gfx], d3: typeof D3 !== 'undefined' && !!D3.on3D && D3.on3D(), varlik: G.ents.length }))));
  if (opt('set', null)) await p.evaluate((kv) => { for (const x of kv.split(',')) { const [k, v] = x.split('='); G.settings[k] = isNaN(+v) ? v : +v; } G.saveSettings(); G.resize(); }, opt('set'));
  if (MOB) { await p.evaluate(() => { Input.device = 'touch'; Touch.live = true; Object.defineProperty(Input, 'device', { get: () => 'touch', set() {} }); }); await sleep(300); }   // parmakla oynanan düzen: radar, HUD ve düğmeler telefondaki gibi; ölçümün bastığı tuşlar düzeni klavyeye çevirmez
  if (MOB) console.log('telefon', JSON.stringify(await p.evaluate(() => ({ seviye: G.settings.gfxPreset, hyRes: G.settings.hyRes, golge: G.settings.shadows, tuval: [G.canvas.width, G.canvas.height] }))));
  if (opt('cpu', null)) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +opt('cpu') }); console.log('işlemci', opt('cpu') + ' kat yavaş'); }
  }
  await p.evaluate(`(${instrument.toString()})(${has('wrap')}, ${THR})`);
  if (scen === 'crowd') {
    await p.evaluate(() => {
      const city = G.world.towns.find(t => t.id === 'stclement');
      TH.goto(city.cx, city.cy);
      G.godMode = true;
      // Konumları sabitle ki ölçüm sırasında kalabalık dağılmasın.
      for (let i = 0; i < 30; i++) {
        const n = new NPC(city.cx + (i % 6 - 2.5) * 82, city.cy + (Math.floor(i / 6) - 2) * 76, 'traveler', {});
        n.update = () => {};
        G.addEnt(n);
      }
    });
    if (GFX === 2) {
      // Ağ kurulumu karelere yayılır. Geçiş süresini sabit sahne ölçümüne katma.
      await p.waitForFunction(() => D3.on3D() && D3.stream.stats.pend === 0, null, { timeout: 120000 });
      await p.waitForFunction(() => {
        const P = window.__perf, n = D3.state.meshes.size;
        P.stable = n === P.lastSize ? P.stable + 1 : 0;
        P.lastSize = n;
        return P.stable >= 3;
      }, null, { timeout: 120000 });
    }
  }
  if (scen === 'fight') {
    await p.evaluate(() => {
      const city = G.world.towns.find(t => t.id === 'stclement'), P = G.player; TH.goto(city.cx, city.cy); G.godMode = true; P.weapons.add('cattleman'); P.equipWeapon('cattleman');
      const at = (d0, d1) => { for (let k = 0; k < 60; k++) { const a = Math.random() * 6.283, d = d0 + Math.random() * (d1 - d0), x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d; if (!G.world.blocked(x, y, 6) && !G.world.buildingAtPx(x, y)) return [x, y]; } return [P.x + d0, P.y]; };
      const X = window.__fight = { t: 0, men: [] }, of = G.update; P.hurt = () => {};
      G.update = function (dt) {
        const F = X, live = (r) => F.men.filter(e => !e.remove && !e.dead && e.__r === r).length; F.t += dt; P.hp = P.maxHp;
        const add = (r) => { const q = at(r === 'bandit' ? 90 : 40, r === 'bandit' ? 190 : 200), n = new NPC(q[0], q[1], r, {}); n.__r = r; if (r === 'bandit') { n.hostile = n.aggro = true; n.weapon = 'cattleman'; n.hp = n.maxHp = 400; } n.keep = true; F.men.push(n); G.addEnt(n); };
        if (live('bandit') < 12) add('bandit'); if (live('traveler') < 24) add('traveler');
        if (F.t - (F.b || 0) > 3) { F.b = F.t; const q = at(50, 130); G.explode(q[0], q[1], P); }
        if (F.t - (F.s || 0) > 0.3) { F.s = F.t; P.clip.cattleman = 6; const e = F.men.find(e => !e.dead && e.__r === 'bandit'); if (e) { P.aimAng = Math.atan2(e.y - P.y, e.x - P.x); Audio_.shot('pistol', 0.5); FX.muzzle && FX.muzzle(P.x + 10 * Math.cos(P.aimAng), P.y + 10 * Math.sin(P.aimAng), P.aimAng); } }
        return of.call(this, dt);
      };
    });
    await sleep(6000);
  }
  if (has('nogl') && !MENU) await p.evaluate(() => {
    const g = D3.renderer && D3.renderer.gl; if (!g) return; const N = window.__gl = { calls: 0, tris: 0, frames: 0 };
    g.drawElements = (m, n) => { N.calls++; N.tris += n / 3; }; g.drawArrays = (m, f, n) => { N.calls++; N.tris += n / 3; };
    g.drawElementsInstanced = (m, n, t, o, k) => { N.calls++; N.tris += n / 3 * k; }; g.drawArraysInstanced = (m, f, n, k) => { N.calls++; N.tris += n / 3 * k; };
  });
  if (has('calls')) await p.evaluate(() => {   // WebGL ve 2D tuval çağrıları, ada göre (Safari'de her GL çağrısı ekran kartı sürecine ayrı iletidir)
    const C = window.__calls = new Map(), hook = (o, tag) => { for (const k of Object.getOwnPropertyNames(o)) { const d = Object.getOwnPropertyDescriptor(o, k);
      if (d && typeof d.value === 'function' && k !== 'constructor') { const f = d.value, n = tag + k; o[k] = function () { C.set(n, (C.get(n) || 0) + 1); return f.apply(this, arguments); }; }
      else if (d && d.set && /^(filter|shadowBlur|globalCompositeOperation|font)$/.test(k)) Object.defineProperty(o, k, { get: d.get, set(v) { const n = tag + k + '='; C.set(n, (C.get(n) || 0) + 1); d.set.call(this, v); }, configurable: true }); } };
    hook(WebGL2RenderingContext.prototype, 'gl.'); hook(CanvasRenderingContext2D.prototype, '2d.');
  });
  await sleep(3000);   // ısınma
  if (has('tris')) console.log('ÜÇGENLER (bin; bir kare)', JSON.stringify(await p.evaluate(() => {   // hangi tür ağ kaç üçgen çiziyor
    const R = D3.renderer, o = R.render, names = new Map(); let out = null;
    for (const [k, m] of D3.state.meshes) names.set(m, k.split('|')[0]);
    return new Promise(res => { R.render = function (sc, view, act, ...r) {
      const q = o.call(this, sc, view, act, ...r); if (out) return q; out = { duran: 0, canli: act.length };
      const n = (m) => (m.count || m.n || 0) / 3000; for (const P of sc.parts) out.duran += P.ground ? 0 : n(P.mesh);
      for (const a of act) { const k = names.get(a.mesh) || '?'; out[k] = (out[k] || 0) + n(a.mesh); } for (const k in out) out[k] = Math.round(out[k] * 10) / 10; delete R.render; res(out); return q; }; });
  })));
  const reset = () => p.evaluate(() => { const P = window.__perf; if (window.__calls) __calls.clear(); P.frames.length = 0; P.stream.length = 0; P.spikes.length = 0; P.tot.clear(); });
  await reset();
  let cdp = null;
  if (has('heap')) { cdp = await ctx.newCDPSession(p); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
  fs.mkdirSync(OUT, { recursive: true });
  const traceFile = path.join(OUT, `perf-${scen}.trace.json`);
  if (has('trace')) await browser.startTracing(p, { path: traceFile, categories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.cpu_profiler'] });
  let prof = null;
  if (has('prof')) { prof = await ctx.newCDPSession(p); await prof.send('Profiler.enable'); await prof.send('Profiler.setSamplingInterval', { interval: 200 }); await prof.send('Profiler.start'); }
  const T0 = Date.now();
  const mount = () => p.evaluate(() => { const P = G.player, h = G.horse; if (h) { h.x = P.x + 6; h.y = P.y; P.mount(h, true); P.mountAnim = null; } });
  if (scen === 'crowd' || scen === 'fight' || MENU) {
    if (has('nogl')) await p.evaluate(() => { __gl.calls = __gl.tris = 0; });
    await sleep(SECS * 1000);
  } else if (scen === 'town' || scen === 'city') {
    if (scen === 'city') {
      const info = await p.evaluate(() => { const T = G.world.towns.filter(t => !t.ghost), n = (t) => G.world.buildings.filter(b => b.town === t.id).length; T.sort((a, b) => n(b) - n(a)); TH.goto(T[0].cx, T[0].cy); return [T[0].n, n(T[0])]; });
      console.log('şehir', JSON.stringify(info));
      await sleep(4000); await reset();
    }
    const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
    for (let i = 0; Date.now() - T0 < SECS * 1000; i++) { const k = keys[i % 4]; await p.keyboard.down(k); await sleep(1600); await p.keyboard.up(k); await sleep(200); }
  } else if (scen === 'ride') {
    await mount(); await sleep(500);
    const dirs = [['KeyD'], ['KeyD', 'KeyS'], ['KeyS'], ['KeyA', 'KeyS'], ['KeyA'], ['KeyW', 'KeyA'], ['KeyW'], ['KeyW', 'KeyD']];
    let di = 0, last = null, stuck = 0;
    await p.keyboard.down('ShiftLeft');
    for (const k of dirs[di]) await p.keyboard.down(k);
    while (Date.now() - T0 < SECS * 1000) {
      await sleep(700);
      const pos = await p.evaluate(() => [G.player.x, G.player.y]);
      stuck = last && Math.hypot(pos[0] - last[0], pos[1] - last[1]) < 40 ? stuck + 1 : 0; last = pos;
      if (stuck >= 2) { for (const k of dirs[di]) await p.keyboard.up(k); di = (di + 2) % dirs.length; for (const k of dirs[di]) await p.keyboard.down(k); stuck = 0; }
    }
    for (const k of dirs[di]) await p.keyboard.up(k);
    await p.keyboard.up('ShiftLeft');
  } else if (scen === 'fly' || scen === 'entertown') {
    await mount();
    await p.evaluate((enter) => {
      const P = G.player, of = G.update;
      if (enter) {
        // en yakın öbür kasabanın 1400 px batısından merkezine doğru
        const t = G.world.towns.filter(t => !t.ghost && Math.hypot(t.cx - P.x, t.cy - P.y) > 2000).sort((a, b) => Math.hypot(a.cx - P.x, a.cy - P.y) - Math.hypot(b.cx - P.x, b.cy - P.y))[0];
        P.x = t.cx - 1400; P.y = t.cy; if (P.riding) { P.riding.x = P.x; P.riding.y = P.y; }
        G.update = function (dt) { const d = Math.hypot(t.cx - P.x, t.cy - P.y); if (d > 40) { const k = Math.min(1, 220 * dt / d); P.x += (t.cx - P.x) * k; P.y += (t.cy - P.y) * k; if (P.riding) { P.riding.x = P.x; P.riding.y = P.y; } } return of.call(this, dt); };
      } else {
        let ang = 0.3;
        G.update = function (dt) {
          let nx = P.x + Math.cos(ang) * 260 * dt, ny = P.y + Math.sin(ang) * 260 * dt;
          if (nx < 400 || ny < 400 || nx > WW * 16 - 400 || ny > WH * 16 - 400) { ang += Math.PI * 0.6; nx = P.x; ny = P.y; }
          P.x = nx; P.y = ny; if (P.riding) { P.riding.x = nx; P.riding.y = ny; }
          return of.call(this, dt);
        };
      }
    }, scen === 'entertown');
    await sleep(SECS * 1000);
  } else { console.error('bilinmeyen senaryo: ' + scen); process.exit(2); }
  if (has('trace')) await browser.stopTracing();
  if (MENU) console.log('MENÜ', JSON.stringify(await p.evaluate(() => { const S = UI.scene; return { kisiTuvali: S.who && S.who.width, etkiTuvali: S.fx.width, q: +S.q.toFixed(2), saat: +S.hour.toFixed(1), cizilen: S.shots }; })));
  const R = await p.evaluate(() => { const P = window.__perf; return { frames: P.frames, stream: P.stream, spikes: P.spikes, iso: P.iso, tot: [...P.tot].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => [k, v / Math.max(1, P.frames.length)]) }; });
  const ms = R.frames.map(f => f[1]).sort((a, b) => a - b);
  if (has('dom')) {   // sayfanın hangi öğeleri ne sıklıkta değişiyor (her değişiklik biçem, yerleşim ve katman işi doğurur)
    const D = await p.evaluate(() => new Promise(done => {
      const m = new Map(), f0 = G.fno, ob = new MutationObserver(L => { for (const r of L) { const e = r.target.nodeType === 1 ? r.target : r.target.parentElement || {}, k = (e.id ? '#' + e.id : '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ').slice(0, 2).join('.')) + ' ' + (r.attributeName || r.type); m.set(k, (m.get(k) || 0) + 1); } });
      ob.observe(document.documentElement, { attributes: true, childList: true, characterData: true, subtree: true });
      setTimeout(() => { ob.disconnect(); const n = Math.max(1, G.fno - f0); done([...m].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => k + ' ' + (v / n).toFixed(2))); }, 6000);
    }));
    console.log('SAYFA DEĞİŞİKLİKLERİ (kare başına)\n  ' + D.join('\n  '));
  }
  if (has('nogl')) console.log('ÇİZİM (kare başına)', JSON.stringify(await p.evaluate((n) => ({ cagri: Math.round(__gl.calls / n), ucgenBin: Math.round(__gl.tris / n / 1000) }), Math.max(1, ms.length))));
  console.log('KARE (JS ms)', JSON.stringify({ kare: ms.length, p50: r1(q(ms, 0.5)), p90: r1(q(ms, 0.9)), p99: r1(q(ms, 0.99)), enKotu: r1(ms[ms.length - 1] || 0), ['>' + THR]: ms.filter(x => x > THR).length, '>33': ms.filter(x => x > 33).length }));
  if (has('calls')) console.log('ÇAĞRILAR (kare başına)\n  ' + (await p.evaluate((n) => { let g = 0, d = 0; const L = [...__calls]; for (const [k, v] of L) if (k.startsWith('gl.')) g += v; else d += v; return ['WebGL toplam ' + (g / n).toFixed(0), '2D toplam ' + (d / n).toFixed(0), ...L.sort((a, b) => b[1] - a[1]).slice(0, 48).map(([k, v]) => k + ' ' + (v / n).toFixed(1))]; }, Math.max(1, ms.length))).join(' | '));
  if (R.stream.length) {
    const calls = R.stream.map(x => x[3]).sort((a, b) => a - b);
    console.log('3B ÇİZİM ÇAĞRISI (kare başına)', JSON.stringify({ p50: q(calls, 0.5), p90: q(calls, 0.9) }));
    const a = R.stream.map(x => x[0]).sort((x, y) => x - y);
    console.log('3B SAHNE AKIŞI (ms/kare)', JSON.stringify({ ort: r1(a.reduce((x, y) => x + y, 0) / a.length), p90: r1(q(a, 0.9)), p99: r1(q(a, 0.99)), enKotu: r1(a[a.length - 1]), kurulanParca: R.stream[R.stream.length - 1][1] - R.stream[0][1], yakindaEksikKare: R.stream.filter(x => x[2] > 0).length }));
  }
  if (has('wrap')) {
    console.log('KARE BAŞI ORTALAMA ÖZ SÜRE (ms)');
    for (const [k, v] of R.tot) console.log('  ' + v.toFixed(3).padStart(7) + '  ' + k);
    console.log('EN UZUN KARELER');
    for (const s of R.spikes.sort((a, b) => b.ms - a.ms).slice(0, 10)) console.log('  ' + s.ms.toFixed(1).padStart(6) + ' ms  ' + s.top.join(' | '));
  }
  if (cdp) {
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const self = new Map();
    const walk = (n) => { const c = n.callFrame, k = (c.functionName || '(anon)') + (c.url ? '@' + c.url.split('/').pop() + ':' + (c.lineNumber + 1) : ''); self.set(k, (self.get(k) || 0) + n.selfSize); for (const ch of n.children || []) walk(ch); };
    walk(profile.head);
    const total = [...self.values()].reduce((x, y) => x + y, 0);
    console.log('BELLEK AYIRMA (örneklenmiş) toplam ' + (total / 1e6).toFixed(1) + ' MB / ' + SECS + ' sn');
    for (const [k, v] of [...self].sort((x, y) => y[1] - x[1]).slice(0, 20)) console.log('  ' + (v / 1e6).toFixed(2).padStart(8) + ' MB  ' + k);
  }
  if (prof) {
    const { profile } = await prof.send('Profiler.stop');
    const dt = new Map(), self = new Map();
    for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
    for (const n of profile.nodes) { const c = n.callFrame, k = (c.functionName || '(anon)') + (c.url ? ' @' + c.url.split('/').pop() + ':' + (c.lineNumber + 1) : ''); self.set(k, (self.get(k) || 0) + (dt.get(n.id) || 0)); }
    const total = [...self.values()].reduce((x, y) => x + y, 0);
    console.log('İŞLEMCİ PROFİLİ (öz süre, toplam ' + (total / 1000).toFixed(0) + ' ms)');
    for (const [k, v] of [...self].sort((x, y) => y[1] - x[1]).slice(0, 30)) console.log('  ' + (v / total * 100).toFixed(1).padStart(5) + '%  ' + k);
    // kapsayan süre: işlevin kendisi ve çağırdıkları (özyinelemede bir kez sayılır)
    const by = new Map(profile.nodes.map(n => [n.id, n])), inc = new Map(), nm = (n) => { const c = n.callFrame; return (c.functionName || '(anon)') + (c.url ? ' @' + c.url.split('/').pop() + ':' + (c.lineNumber + 1) : ''); };
    const go = (n, seen) => { let t = dt.get(n.id) || 0; const k = nm(n), own = !seen.has(k); if (own) seen.add(k); for (const c of n.children || []) t += go(by.get(c), seen); if (own) { seen.delete(k); inc.set(k, (inc.get(k) || 0) + t); } return t; };
    go(profile.nodes[0], new Set());
    console.log('KAPSAYAN SÜRE (kare başına ms)');
    for (const [k, v] of [...inc].filter(([k]) => / @/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, +opt('top', 60))) console.log('  ' + (v / 1000 / Math.max(1, ms.length)).toFixed(2).padStart(6) + '  ' + k);
  }
  if (has('trace')) { traceSummary(traceFile); console.log('izleme kaydı:', path.relative(ROOT, traceFile), '(chrome://tracing ya da DevTools → Performance)'); }
  if (errs.length) console.log('SAYFA HATALARI', errs.slice(0, 5));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
