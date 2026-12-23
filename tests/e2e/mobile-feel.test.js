'use strict';
/* Telefon deneyimi: ekrandaki düğmelerin yeri, boyu ve düzeni oyuncunun (Ayarlar → Kontroller, js/touch.js editOpen); solak düzen,
   sabit çubuk, kendiliğinden ilerleme, titreşim; çentik ve alt çubuk payı (viewport-fit=cover); genel haritanın oyun sürerken
   bölge bölge dolması (World.mapFill) ve tek seferde çizilenle aynı olması; güçlü telefonda tam çözünürlük (G.sharpTry);
   kayıt yokken de dosyadan alma yolu */
module.exports = {
  name: 'Telefon deneyimi (düğme düzeni, çentik, harita dolması)',
  timeout: 200000,
  async run(t) {
    const W = 852, H = 393, PAY = { left: 59, right: 59, bottom: 21, top: 0 };
    const p = await t.page({ touch: true, viewport: { width: W, height: H } });
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { ...PAY, leftMax: 59, rightMax: 59, bottomMax: 21, topMax: 0 } });
    await p.evaluate(() => { UI._safeT = -1e9; UI.safe(); });
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const at = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), Math.round(r.width)]; }, sel);
    const tap = async (sel) => { const c = await at(sel); await p.touchscreen.tap(c[0], c[1]); await frames(2); };
    const drag = async (sel, x, y) => { const c = await at(sel); await touch('touchStart', [[c[0], c[1], 1]]); for (let i = 1; i <= 4; i++) await touch('touchMove', [[c[0] + (x - c[0]) * i / 4, c[1] + (y - c[1]) * i / 4, 1]]); await touch('touchEnd', []); await frames(2); return at(sel); };
    // ekranda görünen ve çentiğin ya da alt çubuğun altına giren öğeler
    const under = (sels) => p.evaluate(([sels, P]) => { const o = []; for (const s of sels) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue; if (r.left < P.left - 1 || r.right > innerWidth - P.right + 1 || r.bottom > innerHeight - P.bottom + 1) o.push([s, Math.round(r.left), Math.round(r.right), Math.round(r.bottom)]); } return o; }, [sels, PAY]);

    await t.step('menü: kayıt yokken de dosyadan almaya gidilir; menü ve karakter ekranı çentiğin altında kalmaz', async () => {
      await p.evaluate(() => Promise.all(document.querySelector('#mm-items').getAnimations({ subtree: true }).filter(a => a.effect.getComputedTiming().endTime < 1e5).map(a => a.finished.catch(() => 0))));
      t.eq(await under(['.mm-item', '.mm-title h1', '#mm-wiki', '.mm-ver']), [], 'ana menü');
      await tap('.mm-item[data-id="file"]');
      t.ok(await p.evaluate(() => UI.top().el.classList.contains('slots') && /Dosyadan Al/.test(UI.top().el.textContent)), 'yuva ekranı, Dosyadan Al');
      await p.evaluate(() => { UI.pop(); UI.closeAll(); UI.showCreate(1); }); await t.sleep(300);
      t.eq(await under(['.cr-tab', '.cr-stage', '.cr-left', '.create button']), [], 'karakter ekranı');
    });

    await p.evaluate(() => { UI.closeAll(); UI.showMainMenu(); }); await frames(3);
    await t.newGame({ page: p });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; TH.clearNpcs(); const s = TH.openSpot(); TH.goto(s[0], s[1]); });
    await p.touchscreen.tap(W / 2, 20); await frames(3);

    await t.step('oyunda pencereler, harita ve düğmeler çentik ile alt çubuğun dışında', async () => {
      t.eq(await under(['#touch .tb', '.tn-button']), [], 'düğmeler');
      for (const [ad, f] of [['çanta', () => UI.openSatchel()], ['günlük', () => UI.openJournal()], ['ayarlar', () => UI.openSettings(4)], ['duraklat', () => UI.openPause()], ['rehber', () => UI.openWelcome()], ['işletme defteri', () => UI.openFirm()]]) {
        await p.evaluate(() => UI.closeAll()); await p.evaluate(f); await t.sleep(250);
        t.eq(await under(['.panel:not(.pause):not(.firmbook)', '.panel .p-close', '.panel .p-foot > *', '.panel .p-title', '.wl-go', '.fb-nav', '.fb-right']), [], ad);
      }
      await p.evaluate(() => { UI.closeAll(); UI.openMap(); }); await t.sleep(300);
      t.eq(await under(['#map-legend', '#map-me', '#map-hint', '#map-pins']), [], 'harita');
      t.eq(await p.evaluate(() => UI.safe()), { t: 0, r: 59, b: 21, l: 59 }, 'tuvaldeki süsler için pay');
      await p.evaluate(() => UI.closeAll()); await frames(3);
    });

    await t.step('telefonda kontrol ayarları dokunmatiğe göre: kol ve fare satırları yok', async () => {
      await p.evaluate(() => UI.openSettings(4)); await frames(2);
      const k = await p.evaluate(() => [...document.querySelectorAll('.st-row')].map(n => n.dataset.k));
      for (const x of ['tkEdit', 'tkSize', 'tkOp', 'tkSens', 'tkLeft', 'tkFix', 'tkAuto', 'keys']) t.ok(k.includes(x), x, k);
      t.ok(!k.includes('padGlyphs') && !k.includes('d3Sens'), 'kol ve fare satırı görünmez', k);
    });

    await t.step('düğmeler sürüklenerek yerleştirilir; binişen kırmızı görünür, ekrandan çıkmaz, kayıtlı kalır', async () => {
      await tap('.st-row[data-k="tkEdit"]'); t.ok(await p.evaluate(() => !!Touch.edit && !document.querySelector('#touch').classList.contains('hidden')), 'yerleştirme ekranı');
      t.eq((await drag('#touch .tb-fire', 520, 330)).slice(0, 2), [520, 330], 'ateş taşındı');
      t.eq((await drag('#touch .t-stick', 230, 240)).slice(0, 2), [230, 240], 'çubuk taşındı');
      await drag('#touch .tb-wheel', W - 2, H - 2); t.eq(await under(['#touch .tb-wheel']), [], 'köşeye itilse de ekranda');
      const w = await at('#touch .tb-interact'); await drag('#touch .tb-work', w[0] + 12, w[1]);
      t.ok(await p.evaluate(() => document.querySelector('.tb-work').classList.contains('clash') && document.querySelector('.tb-interact').classList.contains('clash') && !document.querySelector('.tb-fire').classList.contains('clash')), 'binişenler işaretli');
      await tap('.te-bar [data-te="ok"]');
      t.eq(await p.evaluate(() => [Touch.edit, UI.top().el.classList.contains('settings'), !!document.querySelector('.te-bar')]), [null, true, false], 'ayarlara döner');
      await p.evaluate(() => UI.closeAll()); await frames(4);
      t.eq((await at('#touch .tb-fire')).slice(0, 2), [520, 330], 'oyunda yeni yerinde');
      t.ok(await p.evaluate(() => { Platform.flush && Platform.flush(); return new Promise(r => setTimeout(() => r(!!(JSON.parse(localStorage.getItem(SET_KEY)).tkPos || {}).fire), 700)); }), 'ayarda saklandı');
    });

    await t.step('solak düzen aynası; boyut büyüyünce çakışmaz ve radara binmez; varsayılana döner', async () => {
      const r = await p.evaluate(async () => {
        const S = G.settings, B = (s) => { const r = document.querySelector('#touch ' + s).getBoundingClientRect(); return r.left + r.width / 2; }, o = {};
        S.tkPos = null; Touch.layout(); o.sag = [B('.tb-fire'), B('.t-stick')];
        S.tkLeft = true; Touch.layout(); o.sol = [B('.tb-fire'), B('.t-stick')];
        o.bin = []; for (const L of [false, true]) for (let k = 0; k < 5; k++) {
          S.tkLeft = L; S.tkSize = k; Touch.layout();
          const R = [...document.querySelectorAll('#touch .tb.rc, #touch .tb.t, #touch .tz-map')].map(n => { const off = n.classList.contains('off'); n.classList.remove('off'); const r = n.getBoundingClientRect(); if (off) n.classList.add('off'); return [n.dataset.tb || 'radar', r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }).filter(q => q[3] > 0);
          for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (Math.hypot(R[i][1] - R[j][1], R[i][2] - R[j][2]) < R[i][3] + R[j][3] - 4) o.bin.push([L, k, R[i][0], R[j][0]]);
        }
        S.tkLeft = false; S.tkSize = 2; Touch.layout(); return o;
      });
      t.ok(r.sag[0] > W / 2 && r.sag[1] < W / 2 && Math.abs(r.sol[0] - (W - r.sag[0])) < 2 && Math.abs(r.sol[1] - (W - r.sag[1])) < 2, 'ayna', r);
      t.eq(r.bin, [], 'hiçbir boyda binişme yok');
    });

    await t.step('sabit çubuk hep aynı yerde; değilse parmağın değdiği yerde doğar', async () => {
      const st = async (fix) => { await p.evaluate((f) => { G.settings.tkFix = f; Touch.layout(); }, fix); await touch('touchStart', [[300, 300, 1]]); await frames(2); const r = await p.evaluate(() => [Touch.stick.x0, Touch.stick.y0]); const e = await at('#touch .t-stick'); await touch('touchEnd', []); await frames(2); return [r.map(Math.round), e.slice(0, 2), (await at('#touch .t-stick')).slice(0, 2)]; };
      const a = await st(false), b = await st(true);
      t.eq(a[0], [300, 300], 'parmağın altında'); t.ok(Math.hypot(b[1][0] - b[2][0], b[1][1] - b[2][1]) < 3 && Math.hypot(b[0][0] - 300, b[0][1] - 300) > 40, 'yerinden oynamaz', b);
      await p.evaluate(() => { G.settings.tkFix = false; Touch.layout(); });
    });

    await t.step('çubuğa çift dokununca kendiliğinden ilerler; dokununca durur; pencere açılınca da durur; ayardan kapanır', async () => {
      await p.evaluate(() => { Touch._cam = Touch.cam3D; Touch.cam3D = () => true; });
      const cift = async () => { for (let i = 0; i < 2; i++) { await touch('touchStart', [[200, 300, 1]]); await t.sleep(30); await touch('touchEnd', []); await t.sleep(90); } await frames(3); };
      const y0 = await p.evaluate(() => G.player.y); await cift(); await t.sleep(500);
      const g = await p.evaluate(() => ({ auto: !!Touch.auto, ax: Input.axes[1], run: G.player.sprinting, y: G.player.y, cls: document.querySelector('.t-stick').classList.contains('auto') }));
      t.ok(g.auto && g.ax === -1 && g.run && g.y < y0 - 10 && g.cls, 'ileri koşar', { y0, g });
      await p.evaluate(() => { G.player.sta = G.player.maxSta * 0.1; }); await frames(3); t.ok(await p.evaluate(() => !!Touch.auto && !Touch.act.sprint), 'nefesi azalınca yürür');
      await touch('touchStart', [[200, 300, 1]]); await t.sleep(30); await touch('touchEnd', []); await frames(3);
      t.eq(await p.evaluate(() => [Touch.auto, Input.axes[1]]), [null, 0], 'dokununca durur');
      await t.sleep(600); await cift(); t.ok(await p.evaluate(() => !!Touch.auto), 'yeniden'); await p.evaluate(() => UI.openSatchel()); await frames(3); t.eq(await p.evaluate(() => Touch.auto), null, 'pencerede durur');
      await p.evaluate(() => { UI.closeAll(); G.settings.tkAuto = false; }); await frames(3); await t.sleep(500); await cift(); t.eq(await p.evaluate(() => Touch.auto), null, 'ayar kapalı');
      await p.evaluate(() => { G.settings.tkAuto = true; Touch.cam3D = Touch._cam; });
    });

    await t.step('titreşim ayarı bütün titreşimleri kapatır; kamera hızı farenin ayarından etkilenmez', async () => {
      const r = await p.evaluate(() => {
        const L = []; navigator.vibrate = (m) => { L.push(m); return true; }; const S = G.settings, o = {};
        S.tkBuzz = true; Touch.buzz(6); Input.rumble(1, 1, 400); o.on = L.length; S.tkBuzz = false; Touch.buzz(6); Input.rumble(1, 1, 400); o.off = L.length - o.on; S.tkBuzz = true;
        const k = () => Touch.sens() * (D3.sensMul ? D3.sensMul() : 1); S.d3Sens = 0.5; const a = k(); S.d3Sens = 1; o.same = Math.abs(k() - a) < 1e-6; S.d3Sens = 0.5; S.tkSens = 1; o.fast = k() / a; S.tkSens = 0.5; return o;
      });
      t.eq([r.on, r.off, r.same], [2, 0, true], 'titreşim ve hız'); t.ok(r.fast > 2, 'hız ayarı', r.fast);
    });

    await t.step('güçlü telefonda tam çözünürlük kendiliğinden açılır, hız düşerse geri döner ve bir daha denenmez', async () => {
      const r = await p.evaluate(() => {
        const S = G.settings, eski = { ...S }, o = [], js = G.jsAvg, kay = G.saveSettings; G.saveSettings = () => {}; Object.assign(S, { gfxMobile: true, gfxPreset: 1, hyRes: 1, gfxSharp: undefined }); G._pwG = 0;
        G.jsAvg = 12; for (let i = 0; i < 5; i++) G.sharpTry(60, 60); o.push(!!S.gfxSharp);
        G.jsAvg = 4; for (let i = 0; i < 3; i++) G.sharpTry(60, 60); o.push(G.sharp());
        G.sharpTry(45, 60); o.push(G.sharp()); for (let i = 0; i < 6; i++) G.sharpTry(60, 60); o.push(G.sharp());
        G.jsAvg = js; G.saveSettings = kay; Object.assign(S, eski); if (!('gfxSharp' in eski)) delete S.gfxSharp; return o;
      });
      t.eq(r, [false, true, false, false], 'işlemci dolu: hayır; boş: evet; yavaşlayınca hayır; yeniden denemez');
    });

    await t.step('genel harita: oyuna girince oyuncunun çevresi hazır; işlemci dolu olsa da çevre dolar, uzak bölgeler oyuncu dururken; sonuç tek seferde çizilenle aynı', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player, o = {}, k = W.mapK; const bol = (q) => (Math.floor(P.y / TS / 256) * 64 + Math.floor(P.x / TS / 256));
        W.mapCanvas = null; W.buildMapImage(true); o.taslak = W._mapQ.left.size; W.mapNear(4, P.x / TS, P.y / TS); o.yakin = !W._mapQ.left.has(bol()); o.kalan = o.taslak - W._mapQ.left.size;
        const js = G.jsMs, cek = (n) => { const a = W._mapQ.left.size; for (let i = 0; i < n; i++) { G.jsMs = G.mobileBusy ? 20 : 2; UI.mapTrickle(W); } return a - W._mapQ.left.size; };
        W.mapCanvas = null; W.buildMapImage(true); G.mobileBusy = true; o.cevre = cek(900); o.uzakDolu = W.mapNext(P.x / TS, P.y / TS) > 330 && cek(400) === 0;
        G.mobileBusy = false; UI._mapMv = performance.now(); o.uzakGiderken = cek(60); UI._mapMv = -1e9; UI._mapX = P.x; UI._mapY = P.y; o.uzakDururken = cek(120); G.jsMs = js;
        while (W._mapQ) W.mapFill(50, P.x / TS, P.y / TS);
        const w = W.mapCanvas.width, a = W.mapCanvas.getContext('2d').getImageData(0, 0, w, w).data; o.k = [k, W.mapK, w];
        // tek seferde çizilen, aynı ölçeğe bölge bölge küçültülerek
        const j = W.mapRegion(0, 0, 3072, 3072, 1); let v; do v = j.next(); while (!v.done); const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'), s = document.createElement('canvas'); s.width = s.height = 3072; s.getContext('2d').putImageData(v.value, 0, 0);
        x.imageSmoothingEnabled = true; x.drawImage(s, 0, 0, w, w); const b = x.getImageData(0, 0, w, w).data; let f = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) f++; o.fark = f / (a.length / 4); return o;
      });
      t.ok(r.taslak === 144 && r.yakin && r.kalan >= 4, 'oyuncunun çevresi', r); t.ok(r.cevre >= 1 && r.uzakDolu, 'dolu işlemcide yalnız çevre dolar', r); t.ok(r.uzakGiderken === 0 && r.uzakDururken > 0, 'uzak bölgeler oyuncu dururken', r);
      t.eq(r.k[2], r.k[1] * 3072, 'telefonda yarım ölçek'); t.ok(r.fark < 0.002, 'aynı resim', r);
    });

    await t.step('açık pencerenin arkasındaki dünya her karede yeniden çizilmez', async () => {
      const say = () => p.evaluate(() => new Promise(r => { let n = 0, k = 0; const o = G.render; G.render = function (...a) { n++; return o.apply(this, a); }; const f = () => (++k >= 60 ? (G.render = o, r(n)) : requestAnimationFrame(f)); requestAnimationFrame(f); }));
      const oyun = await say(); await p.evaluate(() => UI.openSatchel()); const pencere = await say(); await p.evaluate(() => UI.closeAll());
      t.ok(oyun > 25 && pencere < oyun * 0.5, 'pencerede seyrek', { oyun, pencere });
    });
  },
};
