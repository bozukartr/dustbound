'use strict';
/* Telefonda ses ayarları (js/ui.js, js/audio.js): kaydırıcı parmağı kendisi izler (tarayıcının kaydırıcısı iPhone'da çubuğa dokunmayı
   saymaz), değerler sese hemen işler ve saklanır; iPhone'da müzik öğesinin sesi düğümlere ulaşmıyorsa çözülmüş sesle sürer */
module.exports = {
  name: 'Mobil ses ayarları ve kayıtlı müzik',
  async run(t) {
    const p = await t.page({ touch: true, viewport: { width: 667, height: 375 } });
    const dok = await p.context().newCDPSession(p);
    const parmak = (type, x, y) => dok.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const cubuk = (key) => p.evaluate((k) => { const r = document.querySelector('.st-row[data-k="' + k + '"] .st-sl-track').getBoundingClientRect(); return [r.x, r.y + r.height / 2, r.width]; }, key);
    const open = () => p.evaluate(() => { G.settings.fullscreen = false; UI.openSettings(1); });
    const row = k => p.locator('.st-row[data-k="' + k + '"]');
    const levels = () => p.evaluate(() => {
      const a = Audio_;
      return [a.master, a.rec, a.sfx, a.amb, a.revSends.sfx, a.revSends.amb].map(n => Math.round(n.gain.value * 100));
    });
    await open();
    await t.step('Dört kanala dokun, müziği artır, efekti azalt', async () => {
      for (const key of ['master', 'music', 'sfx', 'amb']) { const [x, y, w] = await cubuk(key); await p.touchscreen.tap(x + w / 2, y); }
      t.eq(await levels(), [50, 50, 50, 50, 50, 50], 'kanal ve yankı seviyeleri');
      await row('music').locator('.st-step').last().tap();
      await row('sfx').locator('.st-step').first().tap();
      t.eq(await levels(), [50, 55, 45, 50, 45, 50], 'bağımsız beş puanlık adımlar');
    });
    await t.step('Parmağı kaldırmadan sesi kes ve sayfa yenilenince değerleri koru', async () => {
      const r = await row('master').locator('input').boundingBox();
      const cdp = await p.context().newCDPSession(p);
      const drag = (type, x) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: x == null ? [] : [{ x, y: r.y + r.height / 2, id: 1 }],
      });
      await drag('touchStart', r.x + r.width / 2);
      try {
        await drag('touchMove', r.x + 1);
        await p.waitForFunction(() => Audio_.master.gain.value === 0, null, { timeout: 3000 });
      } finally { await drag('touchEnd'); }
      await p.waitForFunction(() => JSON.parse(localStorage.getItem(SET_KEY))?.master === 0);
      await p.reload();
      await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu');
      await open();
      const values = await p.locator('.st-touch-vol input').evaluateAll(inputs => inputs.map(n => n.valueAsNumber));
      t.eq(values, [0, 55, 45, 50, 85], 'dört kaydırıcı kayıtlı konumunda');
      await row('master').locator('.st-step').last().tap();
      t.eq(await levels(), [5, 55, 45, 50, 45, 50], 'sesi geri aç');
    });
    await t.step('Tarayıcının kaydırıcısına bağlı değil: seçiliyken de sürüklenir, çubuğun her yerine dokunulur, liste kaydırılırsa değişmez', async () => {
      const vol = () => p.evaluate(() => Math.round(G.settings.music * 100));
      // dokunuşu yerel kaydırıcı değil oyunun alanı alır (iPhone'da yerel kaydırıcı çubuğa dokunmayı saymaz, odaktayken sürüklenmez)
      t.eq(await p.evaluate(() => { const i = document.querySelector('.st-row[data-k="music"] input'), r = i.getBoundingClientRect(); i.focus(); return [document.activeElement === i, document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).className]; }), [true, 'st-slider'], 'dokunma alanı');
      const [x, y, w] = await cubuk('music');
      await p.touchscreen.tap(x + w * 0.9, y - 14); t.eq(await vol(), 90, 'çubuğun ucuna dokun');
      for (const [a, b] of [[0.9, 0.3], [0.5, 0.75]]) { await parmak('touchStart', x + w * a, y); for (let i = 1; i <= 5; i++) await parmak('touchMove', x + w * (a + (b - a) * i / 5), y + 3); await parmak('touchEnd'); t.eq(await vol(), b * 100, 'sürükle'); }
      await parmak('touchStart', x + w * 0.2, y); for (let i = 1; i <= 6; i++) await parmak('touchMove', x + w * 0.2, y - i * 14); await parmak('touchEnd'); t.eq(await vol(), 75, 'liste kaydırıldı, ses aynı');
      t.ok(await p.evaluate(() => { const i = document.querySelector('.st-row[data-k="music"] input'); i.value = 40; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); return G.settings.music === 0.4; }), 'klavye ve ekran okuyucu yolu');
    });
    await t.step('iPhone: müzik düğümlere ulaşmıyorsa çözülmüş sesle sürer ve ses ayarına uyar', async () => {
      const r = await p.evaluate(async () => {
        const A = Audio_; if (!A.ctx) A.unlock(); await A.ctx.resume(); const bekle = (ms) => new Promise(f => setTimeout(f, ms));
        const an = A.ctx.createAnalyser(); an.fftSize = 8192; A.limiter.connect(an); const b = new Float32Array(8192);
        const guc = async () => { let s = 0; for (let i = 0; i < 8; i++) { an.getFloatTimeDomainData(b); for (const v of b) s += v * v; await bekle(50); } return Math.sqrt(s / 8 / b.length); };
        // öğenin sesi bağlama girmiyor: kaynak düğüm sessiz, öğe kendi başına çalıyor
        const asil = A.ctx.createMediaElementSource; A.ctx.createMediaElementSource = () => A.ctx.createGain(); A._fix = true;
        const f = A.FILES.menu, eski = A.tr; if (eski) for (const k in eski) eski[k].el.pause(); A.tr = null; A.mode = null; A.playMusic('menu');
        const T0 = performance.now(); while (!(A.tr && A.tr.theme && A.tr.theme.el instanceof BufEl && A.tr.theme.el.node) && performance.now() - T0 < 15000) await bekle(100);
        const T = A.tr.theme, o = { buf: T.el instanceof BufEl, caliyor: !!T.el.node, src: T.el.dataset.src === f };
        await bekle(2500); const S = G.settings, ayar = async (m) => { S.music = m; S.master = 0.7; G.applySettings(); await bekle(250); return guc(); };
        const hi = await ayar(1), lo = await ayar(0.25), sifir = await ayar(0); o.oran = hi / lo; o.duyulur = hi > 1e-4; o.sessiz = sifir < 1e-6;
        const c = T.el.currentTime; T.el.pause(); await bekle(150); o.durdu = Math.abs(T.el.currentTime - c) < 0.1; await T.el.play(); await bekle(300); o.surer = T.el.currentTime > c + 0.1;
        let son = 0; T.onEnd = () => { son++; }; T.el.loop = false; T.el.currentTime = T.el.duration - 0.2; await bekle(700); o.bitti = son === 1;   // menüde oyun parçayı hemen yeniden başlatır
        A.ctx.createMediaElementSource = asil; A._fix = false; return o;
      });
      t.ok(r.buf && r.caliyor && r.src, 'çözülmüş parçaya geçti', r); t.ok(r.duyulur && r.oran > 2.5 && r.sessiz, 'ayar sese işler', r); t.ok(r.durdu && r.surer && r.bitti, 'dur, sür, bit', r);
    });
    await t.step('Ses ayarı sabit seviyede doğrudan çalan müziğe de uygulanır', async () => {
      const out = await p.evaluate(() => {
        const a = Object.create(Audio_);
        const el = { volume: 1, muted: false }, fixed = { set volume(v) { throw Error('read only'); } };
        a.tr = { theme: { el, vol: .8 }, piano: { el: fixed, vol: .5 } };
        a.vol = { master: .5, music: 0 }; a.ctx = null;
        a.applyVolumes();
        const muted = [el.volume, el.muted, fixed.muted];
        a.vol.music = .5; a.applyVolumes();
        return [muted, [el.volume, el.muted, fixed.muted]];
      });
      t.eq(out, [[0, true, true], [.2, false, false]], 'müzik kapanır ve ana sesle geri açılır');
    });
  }
};
