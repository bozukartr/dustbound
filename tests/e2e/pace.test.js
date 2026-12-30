'use strict';
/* Kare temposu (js/pace.js): kare hızı sınırının eşit aralıklı olması, telefonda düşünce hafifleyen ve düzelince geri dönen çizim
   kademesi, telefonun kendi 30 karelik kısmasının tanınması, geçici 30 kare ve yeniden deneme; eski bekçinin kalıcı bıraktığı
   ayarların bir kez düzelmesi. 3B görüntünün telefonda kendi tuvalinden verilmesi (js/view3d.js present) */
module.exports = {
  name: 'Kare temposu ve telefonda doğrudan görüntü',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame({ touch: true, viewport: { width: 852, height: 393 }, init: () => { window.__d3Soft = true; } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; TH.clearNpcs(); Input.device = 'touch'; Touch.live = true; });
    await p.touchscreen.tap(426, 12); await p.waitForFunction(() => Touch.on && D3.on3D(), null, { timeout: 30000 });
    await p.evaluate(() => { UI.closeAll(); }); await p.waitForFunction(() => !UI.halts(), null, { timeout: 5000 });   // dokunuş bildirim düğmesine denk geldiyse açılan defter kapanır

    /* Sahte ekran: yenileme hızı (hz), kademeye göre karenin süresi (cost) ve işlemci süresi (js); gerçek döngü durur */
    await p.evaluate(() => {
      window.SIM = {
        begin(set = {}) {
          this.raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; this.S = { ...G.settings }; this.kay = G.storeSettings; this.n = 0; G.storeSettings = () => { this.n++; };
          for (const k of ['gfxSharp', 'gfxHot']) delete G.settings[k];
          Object.assign(G.settings, { gfxMobile: true, fpsCap: 3 }, set); if (set.gfxPreset === undefined) GFX.apply(G.settings, 1);
          Pace.hot = Pace.noFull = Pace.lock = false; Pace.sysN = Pace.q = Pace.scr = Pace.boot = Pace.said = Pace.idleT = 0; Pace.probeT = Pace.upT = Pace.askT = -1e9; Pace.sig = ''; Pace.settings(); Pace.grace = 0; this.ts = performance.now(); G.last = this.ts; G._due = undefined; G.resize();
        },
        run(sec, { hz = 60, cost = () => 8, js = 4, rnd = 0, jit = 0 }) {
          const iv = 1000 / hz, end = this.ts + sec * 1000; let drawn = 0, gap = 0, last = 0, r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, gaps = [];
          while (this.ts < end) {
            const draw = Pace.due(this.ts + (jit ? (R() - 0.5) * jit : 0), Pace.cap()); let c = 0;
            if (draw) { Pace.begin(this.ts); G.jsMs = js; Pace.tick(this.ts); drawn++; if (last) gaps.push(this.ts - last); last = this.ts; c = cost(Pace.lv) * (1 + (R() - 0.5) * rnd); }
            this.ts += Math.max(1, Math.ceil(c / iv - 1e-6)) * iv;
          }
          gap = Math.max(...gaps.slice(5)); return { fps: Math.round(drawn / sec), lv: Pace.lv, lock: Pace.lock, hot: Pace.hot, gap: Math.round(gap), ds: G.ds };
        },
        end() { Object.assign(G.settings, this.S); if (!('gfxHot' in this.S)) delete G.settings.gfxHot; Pace.q = Pace.boot = 0; if (!('gfxSharp' in this.S)) delete G.settings.gfxSharp; G.storeSettings = this.kay; Pace.hot = Pace.noFull = Pace.lock = false; Pace.sysN = 0; Pace.sig = ''; Pace.settings(); Pace.grace = Pace.lockT = 0; Pace.probeT = Pace.upT = Pace.kT = -1e9; Pace.w = null; G._due = undefined; G.last = performance.now(); G.resize(); window.requestAnimationFrame = this.raf; requestAnimationFrame((q) => G.frame(q)); },
      };
    });

    await t.step('kare hızı sınırı eşit aralıklı: ekran 60\'tan biraz hızlıyken de kare atlanmaz; 30\'da hep ikide bir', async () => {
      const r = await p.evaluate(() => {
        SIM.begin(); const o = [], T = Pace.tick; Pace.tick = () => {}; const G2 = (cap, hz, jit) => { G.settings.fpsCap = cap; G._due = undefined; const q = SIM.run(20, { hz, jit }); return [q.fps, q.gap]; };
        o.push(G2(3, 60.06, 1), G2(3, 59.9, 1), G2(4, 60.06, 1), G2(4, 30.02, 1), G2(3, 30, 1), G2(3, 120, 1)); Pace.tick = T; SIM.end(); return o;
      });
      t.eq(r, [[60, 17], [60, 17], [30, 33], [30, 33], [30, 33], [60, 17]], '[kare, en uzun aralık]');
    });

    await t.step('rahat telefon: yarım çözünürlükle başlar, tam çözünürlüğe çıkar; ağır gelirse iner, sonra daha geç dener; ayarlar değişmez', async () => {
      const r = await p.evaluate(() => {
        SIM.begin(); const S = G.settings, once = [S.gfxPreset, S.fpsCap, S.hyRes, S.shadows].join(), o = {}; o.bas = [Pace.lv, G.ds];
        o.cik = SIM.run(40, { cost: () => 9 }); const n3 = Pace.need[3];
        o.agir = SIM.run(14, { cost: (l) => (l >= 3 ? 25 : 9), rnd: 0.5 }); o.sonra = Pace.need[3] > n3; o.dur = SIM.run(20, { cost: (l) => (l >= 3 ? 25 : 9), rnd: 0.5 });
        o.ayni = once === [S.gfxPreset, S.fpsCap, S.hyRes, S.shadows].join(); SIM.end(); return o;
      });
      t.eq(r.bas, [2, 1], 'başlangıç'); t.eq([r.cik.lv, r.cik.ds], [3, 2], 'tam çözünürlük'); t.eq([r.agir.lv, r.agir.ds], [2, 1], 'geri iner'); t.ok(r.sonra, 'sonraki deneme gecikir'); t.eq([r.dur.lv, r.dur.fps], [2, 60], 'yeniden hemen denemez'); t.ok(r.ayni, 'ayarlar aynı');
    });

    await t.step('ağır sahne: kademe iner, sahne geçince hepsi geri gelir', async () => {
      const r = await p.evaluate(() => { SIM.begin(); const o = [SIM.run(8, {}), SIM.run(12, { cost: (l) => [9, 15, 26, 40][l], rnd: 0.3 }), SIM.run(50, {})]; SIM.end(); return o.map(q => [q.lv, q.fps]); });
      t.eq(r[0], [2, 60], 'önce'); t.ok(r[1][0] <= 1, 'hafifler', r[1]); t.ok(r[2][0] >= 2 && r[2][1] >= 59, 'geri döner', r[2]);
    });

    await t.step('telefon kendisi 30\'a kısınca (ısı, Düşük Güç Modu): kalite düşmez, 30 sabitlenmez, hiçbir şey kaydedilmez; kısma bitince 60', async () => {
      const r = await p.evaluate(() => {
        SIM.begin(); const o = [], S = G.settings, once = [S.gfxPreset, S.fpsCap, S.shadows].join(); o.push(SIM.run(8, {})); SIM.run(16, { hz: 30, js: 5, jit: 1 });
        const w = SIM.run(60, { hz: 30, js: 5, jit: 1 }); w.goal = Pace.goal(); o.push(w, SIM.run(20, { hz: 60 }));
        o.push(once === [S.gfxPreset, S.fpsCap, S.shadows].join(), SIM.n); SIM.end(); return o;
      });
      t.eq([r[1].fps, r[1].lv, r[1].hot, r[1].lock, r[1].goal, r[1].gap], [30, 2, true, false, 30, 33], 'kısılmışken'); t.eq([r[2].fps, r[2].hot, r[2].lv >= 2], [60, false, true], 'sonra'); t.eq(r.slice(3), [true, 0], 'ayarlar');
    });

    await t.step('30\'un nedeni ayrılır: ağır gelen çizim telefonun kısması sanılmaz, kademe iner ve 60 gelir; kısan telefon bir kez söylenir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, feeds = () => TH.feeds.filter(f => /30/.test(f)).length; TH.feeds.length = 0;
        SIM.begin(); const c = { cost: (l) => [12, 22, 22, 40][l], js: 4 }; SIM.run(40, c); const q = SIM.run(30, c); o.yuk = [q.fps, q.hot, q.lv, feeds()]; SIM.end();
        SIM.begin(); SIM.run(8, {}); const h = SIM.run(30, { hz: 30, js: 5 }); o.kisma = [h.fps, h.hot, h.lv, feeds()]; SIM.run(60, { hz: 30, js: 5 }); o.bir = feeds();
        // kısma bitti ama çizim ağır: 33 ms sürer; ara ölçüm bunu görür, kademe iner
        const s = SIM.run(260, c); o.bitti = [s.hot, SIM.run(20, c).fps]; SIM.end(); return o;
      });
      t.eq(r.yuk, [60, false, 0, 0], 'yük oyunda'); t.eq([r.kisma, r.bir], [[30, true, 2, 1], 1], 'telefon kısıyor'); t.eq(r.bitti, [false, 60], 'kısma bitince');
    });

    await t.step('pencere açıkken ölçüm: kısma hemen anlaşılır, bitince hemen geri döner; ana menüde kısıksa açılıştan bilinir', async () => {
      const r = await p.evaluate(() => {
        SIM.begin(); const h = UI.halts, o = []; UI.halts = () => true; SIM.run(3, { hz: 30 }); o.push(Pace.hot, Math.round(Pace.scr)); SIM.run(62, { hz: 60 }); o.push(Pace.hot, Math.round(Pace.scr)); UI.halts = h; SIM.end();
        SIM.begin(); const st = G.state; G.state = 'menu'; SIM.run(6, { hz: 30 }); o.push(Pace.hot, Pace.boot > 1); G.state = st; const f0 = TH.feeds.length; SIM.run(10, { hz: 30 }); o.push(TH.feeds.slice(f0).some(f => /tutuyor/.test(f))); SIM.end(); return o;
      });
      t.eq(r, [true, 33, false, 17, true, true, true], 'boş ölçüm');
    });

    await t.step('tam çözünürlükte ısınan telefon sonraki açılışta yarımla başlar, birkaç gün sonra yeniden dener; oyuncu Tam seçtiyse karışılmaz', async () => {
      const r = await p.evaluate(() => {
        const S = G.settings, ac = () => { Pace.sig = ''; Pace.hot = Pace.noFull = false; Pace.settings(); return Pace.lv; }, o = []; SIM.begin(); S.gfxSharp = 1; o.push(ac()); SIM.run(8, {}); SIM.run(20, { hz: 30, js: 5 }); o.push(S.gfxSharp === undefined, ac());
        S.gfxHot -= 5 * 864e5; o.push(ac(), SIM.run(40, { cost: () => 9 }).lv); S.gfxHot = Date.now(); S.hyRes = false; o.push(ac()); SIM.end(); return o;
      });
      t.eq(r, [3, true, 2, 2, 3, 3], 'kademe');
    });

    await t.step('hiçbir kademede tutmuyorsa 30\'a sabitlenir, ara ara 60 denenir; telefon rahatlayınca 60\'a döner', async () => {
      const r = await p.evaluate(() => {
        SIM.begin(); const slow = { cost: () => 21, rnd: 1.5, js: 13 }, o = [SIM.run(40, slow)]; o.push(SIM.run(18, slow)); const pr = Pace.probe; SIM.run(60, slow); o.push(Pace.probe > pr, Pace.lock); SIM.run(120, {}); o.push(SIM.run(20, {}), G.settings.fpsCap); SIM.end(); return o;
      });
      t.ok(r[0].lock || r[1].lock, '30 sabit', r); t.ok(r[1].fps >= 28 && r[1].fps <= 36, 'düzgün 30', r[1]); t.ok(r[2], 'deneme aralığı uzar', r[2]); t.eq([r[4].lock, r[4].fps], [false, 60], 'geri dönüş'); t.eq(r[5], 3, 'ayardaki sınır 60');
    });

    await t.step('oyuncunun seçimi üst sınırdır: Yarım çözünürlük seçen tam çözünürlüğe çıkmaz, Tam seçen Tam başlar', async () => {
      const r = await p.evaluate(() => {
        const o = []; SIM.begin({ gfxMobile: false }); o.push(SIM.run(60, {}).lv); SIM.end();
        SIM.begin({ gfxMobile: false, gfxPreset: 2, ...GFX_PRESETS[2] }); o.push(Pace.lv, SIM.run(10, {}).ds); SIM.end(); return o;
      });
      t.eq(r, [2, 3, 2], 'kademe');
    });

    await t.step('eski bekçinin Düşük + 30 karede bıraktığı telefon bir kez Orta + 60\'a döner; oyuncunun seçimine dokunulmaz', async () => {
      const r = await p.evaluate(() => {
        const S = G.settings, kay = { ...S }, dene = (o) => { for (const k of ['paceV', 'gfxSharp']) delete S[k]; GFX.apply(S, 1); Object.assign(S, o); if (o.gfxPreset === 0) GFX.apply(S, 0); G.paceMigrate({ ...S }); const q = [S.gfxPreset, S.fpsCap, !!S.gfxMobile, S.gfxSharp === undefined]; const y = { ...S }; S.fpsCap = 4; G.paceMigrate({ ...S }); q.push(S.fpsCap); Object.assign(S, y); return q; };
        const o = [dene({ gfxMobile: true, gfxPreset: 0, fpsCap: 4, gfxSharp: -1 }), dene({ gfxMobile: false, gfxPreset: 0, fpsCap: 4 }), dene({ gfxMobile: false, fpsCap: 4 }), dene({ gfxMobile: true, fpsCap: 3 })];
        Object.assign(S, kay); if (!('gfxSharp' in kay)) delete S.gfxSharp; G.applySettings(); return o;
      });
      t.eq(r, [[1, 3, true, true, 4], [1, 3, true, true, 4], [1, 4, false, true, 4], [1, 3, true, true, 4]], '[seviye, sınır, otomatik, tam çözünürlük kaydı silindi, ikinci kez dokunmaz]');
    });

    const px = `(c) => { const k = document.createElement('canvas'); k.width = k.height = 16; const x = k.getContext('2d'); x.drawImage(c, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let a = 0, m = 0; for (let i = 0; i < d.length; i += 4) { a += d[i + 3]; m += d[i] + d[i + 1] + d[i + 2]; } return [a / 256, m / 768]; }`;
    await t.step('3B görüntü kendi tuvalinden: oyunun tuvali saydam üst katman; iki tuval üst üste; sayfa süzgeci ve kayıt resmi birleşik görüntü ister', async () => {
      await p.evaluate(() => { const s = TH.openSpot(); TH.goto(s[0], s[1]); G.clock = Math.floor(G.clock / 1440) * 1440 + 720; });
      await p.waitForFunction(() => D3.state.direct, null, { timeout: 20000 });
      const r = await p.evaluate(async (src) => {
        const px = eval(src), o = {}, f = (n) => new Promise(r => { const f0 = G.fno, k = () => (G.fno - f0 >= n ? r() : requestAnimationFrame(k)); k(); }), gl = document.getElementById('glc'); await f(2);
        const a = gl.getBoundingClientRect(), b = G.canvas.getBoundingClientRect(); o.ust = [gl.nextElementSibling === G.canvas, Math.abs(a.x - b.x) + Math.abs(a.width - b.width) + Math.abs(a.y - b.y) < 0.01, gl.width === G.canvas.width]; o.saydam = px(G.canvas)[0] < 60;
        document.body.classList.add('scn-failfx'); await f(2); o.suzgec = [D3.state.direct, px(G.canvas)[0] > 250]; document.body.classList.remove('scn-failfx'); await new Promise(r => setTimeout(r, 700)); await f(2); o.geri = D3.state.direct;
        const im = new Image(); im.src = G.slotThumb(); await im.decode(); const q = px(im); o.resim = [im.width, q[1] > 20]; await f(2); o.sonra = D3.state.direct;
        G.saveGame(true); await f(3); o.sessiz = !!G._thumbCv && px(G._thumbCv)[1] > 20; o.tekrar = [D3.flat(), px(G.canvas)[0] > 250]; return o;
      }, px);
      t.eq(r, { ust: [true, true, true], saydam: true, suzgec: [false, true], geri: true, resim: [224, true], sonra: true, sessiz: true, tekrar: [true, true] }, 'katmanlar');
    });

    await t.step('FPS göstergesine dokununca ölçüm panoya kopyalanır', async () => {
      await p.evaluate(() => { G.settings.fps = true; G.applySettings(); window.__cp = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (s) => { window.__cp = s; return Promise.resolve(); } } }); });
      await t.sleep(900); const c = await p.evaluate(() => { const r = document.querySelector('#fps').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.touchscreen.tap(c[0], c[1]); await t.sleep(200); const s = await p.evaluate(() => window.__cp);
      t.ok(/^FE .*852x393/.test(s) && /yenileme\/bos/.test(s), 'rapor', s.slice(0, 200));
      await p.evaluate(() => { G.settings.fps = false; G.applySettings(); });
    });
    t.eq(errs, [], 'sayfada hata yok');

    await t.step('ortak arka plan payı: görünen iş varken görünmeyen bekler (en çok 8 kare), dolu karede az harcanır; uzun kare dökümüyle yazılır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, B = BgWork, K = { ...B, slow: B.slow }, st = G.state, vs = Pace.vs;
        const kare = (js, n = 60) => { for (let i = 0; i < n; i++) { B.used = 0; B.begin(js, 16.7); } return B.left; };
        o.bos = kare(3); o.dolu = kare(15); kare(3); B.need = true; B.held = 0; o.bekle = []; for (let i = 0; i < 9; i++) o.bekle.push(B.idle(4)); B.need = false; o.serbest = B.idle(4); B.spend(B.left); o.bitti = B.room(1.2, 3); B.held = 0; o.bitik = B.idle(4);
        B.slow = []; Pace.vs = 16.7; G.state = 'play'; B.note(17, 5); o.kisa = B.slow.length; B.note(40, 22); o.uzun = B.slow.length; o.rapor = B.report().split('\n').pop(); Object.assign(B, K); G.state = st; Pace.vs = vs; return o;
      });
      t.ok(r.bos > 5 && r.dolu <= 1.01, 'boş karede geniş, dolu karede dar pay', r); t.ok(r.bekle.slice(0, 7).every(v => v === 0) && r.bekle[7] > 0 && r.serbest > 1, 'görünen iş önce; bekleme sınırlı', r);
      t.ok(r.bitti === 1.2 && r.bitik === 0, 'payı biten karede yalnız en az iş', r); t.ok(r.kisa === 0 && r.uzun === 1 && /;40;22\.0;/.test(r.rapor), 'yalnız uzun kare, dökümüyle', r);
    });

    await t.step('görünüşü değişen oyuncu hiçbir karede kaybolmaz; yeni modeli birkaç karede hazır olur (iki model kalitesinde)', async () => {
      const r = await p.evaluate(() => {
        const o = [], P = G.player, R = D3.renderer, S = D3.state, render = R.render, kay = { hat: P.look.hat, hy: G.settings.hyRes }; let ag = null;
        R.render = function (sc, view, actors, ...rest) { ag = actors; return render.call(this, sc, view, actors, ...rest); };
        try {
          for (const hy of [1, 0]) {
            G.settings.hyRes = hy; for (let i = 0; i < 4; i++) G.render(0.016); const adlar = () => { const m = new Map(); for (const [k, v] of S.meshes) m.set(v, k); return ag.map(a => m.get(a.mesh)).filter(k => /^live\|/.test(k || '')); };
            const ilk = adlar(), eski = ilk.length; P.look.hat = P.look.hat === '#123456' ? '#654321' : '#123456'; let yok = 0, n = 0; for (; n < 90; n++) { G.render(0.016); const a = adlar(); if (a.length < eski) yok++; if (a.some(k => !ilk.includes(k))) break; } o.push({ hy, eski, yok, n });
          }
        } finally { R.render = render; P.look.hat = kay.hat; G.settings.hyRes = kay.hy; } return o;
      });
      t.ok(r.every(q => q.eski >= 1 && q.yok === 0 && q.n < 90), 'eski model yenisi gelene dek çizilir', r);
    });

    await t.step('ray dilimi adım adım kurulunca tek seferdekiyle aynı', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, gl = D3.renderer.gl, q = W.rails[0], s = q[q.length >> 1], C = 512, x0 = Math.floor(s[0] / C) * C, y0 = Math.floor(s[1] / C) * C;
        const a = D3.railsPart(gl, W, x0, y0, x0 + C, y0 + C), g = D3.railsBegin(gl, W, x0, y0, x0 + C, y0 + C); let n = 1; while (!g.step(0)) n++; const b = g.finish(); return { a: a && a.count, b: b && b.count, n };
      });
      t.ok(r.a > 100 && r.a === r.b && r.n > 1, 'aynı köşe sayısı, birden çok adım', r);
    });
  },
};
