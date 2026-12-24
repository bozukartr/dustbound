'use strict';
/* Dokunmatiğin kendini onarması (js/touch.js heal, settle, adopt): parmağın kalktığı bildirilmese de çubuk ve düğmeler sonraki
   dokunuşta çalışır, karakter kendi kendine yürümez; dik tutulunca oyun durur, çevrilince görüntü, düğmeler ve harita yeni boya
   oturur; pencere kapanınca ekranda duran parmak sürer; arka plana geçince duraklar; sahte kol dokunmatiği kapatmaz */
module.exports = {
  name: 'Dokunmatik: takılan parmak ve ekran çevirme',
  timeout: 180000,
  async run(t) {
    const W = 844, H = 390, p = await t.page({ touch: true, viewport: { width: W, height: H } });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const st = () => p.evaluate(() => ({ vis: Touch.vis, n: Touch.ptr.size, stick: !!Touch.stick, look: !!Touch.look, on: [...document.querySelectorAll('#touch [data-tb].on')].map(n => n.dataset.tb), ax: Touch.ax.slice(0, 2).map(v => +v.toFixed(2)), held: Touch.held, fire: !!Touch.act.fire, x: G.player.x, y: G.player.y }));
    const center = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);

    await p.evaluate(() => { G.settings.fullscreen = false; return G.newGame({ name: 'Ada', look: randomLook('f', new RNG(4)), bg: 'farm', difficulty: 'normal', pace: 'normal', story: false, slot: 1 }); });
    await p.waitForFunction(() => G.state === 'play' && !Film.on, null, { timeout: 60000 });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; });
    await p.touchscreen.tap(W * 0.7, H * 0.5); await frames(5);
    await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await p.waitForTimeout(300);

    await t.step('kalkışı bildirilmeyen parmaktan sonra çubuk yeniden çalışır ve bırakınca durur', async () => {
      // telefon kalkışı bildirmedi: Touch.up bir süre çağrılmaz
      await touch('touchStart', [[200, 280, 1]]); await touch('touchMove', [[200, 220, 1]]); await frames(3);
      const a = await st(); t.ok(a.stick && a.ax[1] < -0.9, 'yürüyor', a);
      await p.evaluate(() => { const u = Touch.up; Touch.up = () => {}; window.GERI = () => { Touch.up = u; }; });
      await touch('touchEnd', []); await frames(3);
      const b = await st(); t.ok(b.stick, 'kaydı kaldı (telefon bildirmedi)', b);
      await p.evaluate(() => GERI());
      await touch('touchStart', [[220, 290, 2]]); await touch('touchMove', [[280, 290, 2]]); await frames(3);
      const c = await st(); t.ok(c.stick && c.ax[0] > 0.9 && Math.abs(c.ax[1]) < 0.2 && c.n === 1, 'yeni parmak çubuğu aldı', c);
      await touch('touchEnd', []); await frames(3);
      const d = await st(); t.ok(!d.stick && d.n === 0 && d.ax[0] === 0, 'bırakınca durdu', d);
    });

    await t.step('bütün parmaklar kalkınca kalan kayıt kendiliğinden silinir', async () => {
      await touch('touchStart', [[200, 280, 1]]); await touch('touchMove', [[200, 220, 1]]); await frames(3);
      await p.evaluate(() => { const u = Touch.up; let first = true; Touch.up = function (e) { if (first && e.type !== 'pointercancel') { setTimeout(() => { first = false; }); return; } return u.call(this, e); }; window.GERI = () => { Touch.up = u; }; });
      await touch('touchEnd', []); await frames(4);
      const r = await st(); await p.evaluate(() => GERI());
      t.ok(!r.stick && r.n === 0 && r.ax[1] === 0, 'karakter kendi kendine yürümüyor', r);
    });

    await t.step('basılı kalmış düğme yeni dokunuşla çalışır', async () => {
      const c = await center('#touch [data-tb="fire"]');
      await p.evaluate(() => { const b = Touch.btns.fire.el; b.classList.add('on'); Touch.ptr.set(987, { k: 'btn', a: 'fire', el: b }); });
      await touch('touchStart', [[c[0], c[1], 1]]); await frames(2);
      const a = await st(); await touch('touchEnd', []); await frames(3); const b = await st();
      t.ok(a.n === 1 && a.on.includes('fire'), 'yeni parmak bastı', a); t.eq([b.n, b.on], [0, []], 'bırakıldı');
    });

    await t.step('dik tutulunca oyun durur ve parmaklar bırakılır; çevrilince görüntü ve düğmeler yerine oturur, oyun sürer', async () => {
      await touch('touchStart', [[200, 280, 1]]); await touch('touchMove', [[200, 220, 1]]); await frames(3);
      await p.setViewportSize({ width: H, height: W }); await p.waitForTimeout(250);
      const a = await st(), k0 = await p.evaluate(() => G.clock); await p.waitForTimeout(700); const b = await st(), k1 = await p.evaluate(() => G.clock);
      t.ok(a.held && !a.stick && a.n === 0, 'duruyor', a); t.ok(a.x === b.x && a.y === b.y && k0 === k1, 'dünya beklemede', [a, b, k0, k1]);
      t.ok(await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display === 'flex'), 'çevir yazısı');
      await touch('touchEnd', []);
      await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(700); await frames(3);
      const c = await p.evaluate(() => ({ held: Touch.held, win: [G.winW, G.winH], vis: Touch.vis, out: Object.values(Touch.btns).filter(b => { const r = b.el.getBoundingClientRect(); return r.width && (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight); }).length, k: G.clock }));
      t.ok(!c.held && c.vis && c.out === 0, 'düğmeler ekranda', c); t.eq(c.win, [W, H], 'görüntü yeni boyda'); await p.waitForTimeout(300); t.ok(await p.evaluate((k) => G.clock > k, c.k), 'oyun sürüyor');
      await touch('touchStart', [[200, 280, 2]]); await touch('touchMove', [[260, 280, 2]]); await frames(3); const d = await st(); await touch('touchEnd', []); await frames(2);
      t.ok(d.stick && d.ax[0] > 0.9, 'çubuk çalışıyor', d);
    });

    await t.step('telefon yeni boyu olay vermeden bildirirse görüntü kendiliğinden düzelir', async () => {
      const r = await p.evaluate(async () => { G.winW = 500; G.winH = 900; G.canvas.style.width = '10px'; await new Promise(f => setTimeout(f, 1700)); return [G.winW, G.winH, parseInt(G.canvas.style.width) > innerWidth]; });
      t.eq(r, [W, H, true], 'bir iki saniyede yeniden ölçüldü');
    });

    await t.step('pencere açılıp kapanırken parmak kalkmadıysa çubuk kaldığı yerden sürer; kalktıysa sürmez', async () => {
      await touch('touchStart', [[200, 280, 1]]); await touch('touchMove', [[200, 220, 1]]); await frames(3);
      await p.evaluate(() => UI.openPause()); await frames(4); const a = await st();
      await p.evaluate(() => UI.closeAll()); await frames(4); await touch('touchMove', [[201, 219, 1]]); await frames(3); const b = await st();
      t.ok(!a.vis && !a.stick, 'pencerede bırakıldı', a); t.ok(b.vis && b.stick && b.ax[1] < -0.9, 'kapanınca yürüyor', b);
      await p.evaluate(() => UI.openPause()); await frames(3); await touch('touchEnd', []); await p.evaluate(() => UI.closeAll()); await frames(4); const c = await st();
      t.ok(!c.stick && c.ax[1] === 0 && await p.evaluate(() => Touch.ghost.size === 0), 'parmak kalkmışsa durur', c);
    });

    await t.step('harita açıkken çevrilince harita yeni boya oturur; takılan harita parmağı sonraki dokunuşu bozmaz', async () => {
      await p.evaluate(() => UI.openMap()); await frames(6);
      await p.setViewportSize({ width: 740, height: 360 }); await p.waitForTimeout(300);
      t.eq(await p.evaluate(() => [UI.mapCanvas.style.width, UI.mapCanvas.style.height]), ['740px', '360px'], 'harita tuvali');
      await p.evaluate(() => { const c = UI.mapCanvas; c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: 300, clientY: 200 })); });
      const z0 = await p.evaluate(() => [UI.map.zoom, UI.map.cx]);
      await touch('touchStart', [[400, 200, 1]]); await touch('touchMove', [[340, 200, 1]]); await touch('touchMove', [[320, 200, 1]]); await frames(2); await touch('touchEnd', []);
      const z1 = await p.evaluate(() => [UI.map.zoom, UI.map.cx]); t.ok(z1[0] === z0[0] && z1[1] !== z0[1], 'tek parmak kaydırdı, yakınlaştırmadı', [z0, z1]);
      await p.evaluate(() => UI.closeAll()); await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(300);
    });

    await t.step('arka plana geçince duraklar; parmak izi okuyucusu gibi sahte kollar sayılmaz', async () => {
      const r = await p.evaluate(async () => {
        const d = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; void d; const m = UI.isModal(); UI.closeAll();
        const B = (n) => Array(n).fill({ value: 0, pressed: false }); return { m, fpc: Input.ghostPad({ mapping: '', axes: [], buttons: B(3) }), pad: Input.ghostPad({ mapping: 'standard', axes: [0, 0, 0, 0], buttons: B(17) }), old: Input.ghostPad({ mapping: '', axes: [0, 0, 0, 0, 0, 0], buttons: B(12) }) };
      });
      t.eq(r, { m: true, fpc: true, pad: false, old: false }, 'duraklatıldı; yalnız sahte kol elenir');
    });
  },
};
