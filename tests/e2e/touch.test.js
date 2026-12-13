'use strict';
/* Telefon ve tablet (js/touch.js): dokunmatik telefonda ilk açılışta telefon ayarları (tam ekran, Orta grafik, 60 kare,
   kare hızı bekçisi); kısa ekranda ana menü sığar; ilk dokunuşta düğmeler belirir, klavye kullanılınca gizlenir; düğmeler
   ekranın içinde ve üst üste binmez; sol çubuk yürütür, halkanın dışına itince koşturur; Nişan dokunuşla açılıp kapanır
   (basılı tutulunca bırakınca kapanır), Ateş ateş eder; dokunuşun ardından gelen taklit fare olayları ateş sayılmaz ve
   cihazı klavyeye çevirmez; Etkileşim düğmesinde o anki iş yazar; silah çarkı dokunarak kullanılır; pencerelerin alt
   simgelerine dokunulur; harita parmakla kıstırılınca yakınlaşır, dokunuş hedef koyar, basılı tutmak işaret adı sorar;
   Kontroller'de Dokunmatik sekmesi; dik tutulunca yön uyarısı. Masaüstünde (dokunmatik yok) düğmeler kurulmaz.
   3B bağlamı kopunca (telefonda uygulama arka plana geçince) çizici yeniden kurulur, ayar Melez'e dönmez. */
module.exports = {
  name: 'Dokunmatik kontroller ve telefon ekranı',
  timeout: 300000,
  async run(t) {
    await t.step('masaüstünde (dokunmatik yok) düğmeler kurulmaz, telefon ayarları uygulanmaz', async () => {
      const d = await t.page();
      const r = await d.evaluate(() => ({ avail: Touch.avail, el: !!document.getElementById('touch'), dev: document.body.classList.contains('touchdev'), mob: G.isMobile(), preset: G.settings.gfxPreset, fs: !!G.settings.fullscreen }));
      t.eq(r, { avail: false, el: false, dev: false, mob: false, preset: 2, fs: false }, 'masaüstü olduğu gibi');
    });

    const W = 844, H = 390;
    const p = await t.page({ touch: true, viewport: { width: W, height: H } });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) });
    const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const center = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
    const tap = async (sel) => { const c = await center(sel); t.ok(c, `${sel} ekranda`); await p.touchscreen.tap(c[0], c[1]); await frames(3); };

    await t.step('telefonda ilk açılış: tam ekran, Orta grafik, 60 kare, kare hızı bekçisi; kısa ekranda ana menü sığar', async () => {
      const r = await p.evaluate(() => ({ mob: G.isMobile(), fs: G.settings.fullscreen, preset: G.settings.gfxPreset, fps: GFX.FPS[G.settings.fpsCap], gm: G.settings.gfxMobile, dev: document.body.classList.contains('touchdev') }));
      t.eq(r, { mob: true, fs: true, preset: 1, fps: 60, gm: true, dev: true }, 'telefon ayarları');
      const fit = await p.evaluate(() => [...document.querySelectorAll('#mm-items .mm-item')].map(e => Math.round(e.getBoundingClientRect().bottom)));
      t.ok(fit.length >= 4 && fit.every(b => b <= H), 'ana menünün bütün seçenekleri ekranda', fit);
    });

    await t.step('ilk dokunuşta dokunmatik kip ve tam ekran (parmak kalkınca); menünün alt satırı tuşsuz', async () => {
      await p.touchscreen.tap(W * 0.7, H * 0.5);
      await frames(3);
      const r = await p.evaluate(() => ({ dev: Input.device, on: Touch.on, cls: document.body.classList.contains('touch'), fs: !!document.fullscreenElement, foot: document.getElementById('mm-foot').textContent }));
      t.eq([r.dev, r.on, r.cls, r.fs], ['touch', true, true, true], 'dokunmatik kip açık, tam ekran');
      t.ok(/dokun/i.test(r.foot) && !/Enter/.test(r.foot), 'alt satır dokunmaya göre', r.foot);
    });

    await t.newGame({ page: p });
    await p.evaluate(() => {
      UI.closeAll(); TH.clearNpcs();
      const s = TH.openSpot(); TH.goto(s[0], s[1]);
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
    });

    await t.step('dokununca düğmeler belirir; hepsi ekranın içinde ve birbirine binmez', async () => {
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(3);
      const r = await p.evaluate(() => {
        const R = [...document.querySelectorAll('#touch .tb')].filter(e => getComputedStyle(e).display !== 'none').map(e => { const b = e.getBoundingClientRect(); return { a: e.dataset.tb, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
        const over = [];
        for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const A = R[i], B = R[j]; if (A.l < B.r - 1 && B.l < A.r - 1 && A.t < B.b - 1 && B.t < A.b - 1) over.push(A.a + '/' + B.a); }
        return { vis: Touch.vis, hidden: document.getElementById('touch').classList.contains('hidden'), n: R.length, out: R.filter(b => b.l < 0 || b.t < 0 || b.r > innerWidth || b.b > innerHeight).map(b => b.a), over };
      });
      t.ok(r.vis && !r.hidden, 'düğmeler görünür', r);
      t.ok(r.n >= 14, 'düğmeler kuruldu', r.n);
      t.eq(r.out, [], 'hepsi ekranın içinde');
      t.eq(r.over, [], 'hiçbiri üst üste binmiyor');
    });

    await t.step('sol çubuk yürütür; halkanın dışına itince koşturur; bırakınca durur', async () => {
      const x0 = await p.evaluate(() => G.player.x), sx = 130, sy = H - 110;
      await touch('touchStart', [[sx, sy, 1]]);
      for (let i = 1; i <= 4; i++) { await touch('touchMove', [[sx + i * 8, sy, 1]]); await frames(1); }
      await t.sleep(500);
      const walk = await p.evaluate(() => ({ x: G.player.x, run: G.player.sprinting, ax: Input.axes[0] }));
      t.ok(walk.x > x0 + 5 && !walk.run && walk.ax > 0.4, 'itince sağa yürür', { x0, walk });
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[sx + 32 + i * 10, sy, 1]]); await frames(1); }
      await t.sleep(300);
      const run = await p.evaluate(() => ({ run: G.player.sprinting, ring: document.querySelector('#touch .t-stick').classList.contains('run') }));
      t.ok(run.run && run.ring, 'halkanın dışında koşar, halka parlar', run);
      await touch('touchEnd', []);
      await frames(3);
      const stop = await p.evaluate(() => ({ ax: Input.axes[0], mv: Input.moveVec().m }));
      t.eq([stop.ax, stop.mv], [0, 0], 'bırakınca durur');
    });

    await t.step('Nişan dokunuşla açılır ve kapanır, basılı tutulunca bırakınca kapanır; Ateş ateş eder', async () => {
      await p.evaluate(() => { const P = G.player; P.weapons.add('cattleman'); P.weapon = 'cattleman'; P.clip.cattleman = 6; P.ammo.pistol = 24; P.reloadT = 0; });
      await frames(3);
      await tap('#touch [data-tb="aim"]');
      await t.sleep(400);
      const on = await p.evaluate(() => ({ aiming: G.player.aiming, act: document.querySelector('#touch [data-tb="aim"]').classList.contains('act') }));
      t.ok(on.aiming && on.act, 'dokununca nişan açık kalır', on);
      const c0 = await p.evaluate(() => G.player.clip.cattleman);
      await tap('#touch [data-tb="fire"]');
      await t.sleep(300);
      t.eq(await p.evaluate(() => G.player.clip.cattleman), c0 - 1, 'Ateş bir mermi attı');
      await tap('#touch [data-tb="aim"]');
      await t.sleep(200);
      t.eq(await p.evaluate(() => G.player.aiming), false, 'yeniden dokununca kapanır');
      const a = await center('#touch [data-tb="aim"]');
      await touch('touchStart', [[a[0], a[1], 3]]);
      await t.sleep(600);
      const held = await p.evaluate(() => G.player.aiming);
      await touch('touchEnd', []);
      await frames(3);
      t.ok(held && !(await p.evaluate(() => G.player.aiming)), 'basılı tutarken açık, bırakınca kapalı');
    });

    await t.step('pencere: düğmeyle açılır, alttaki ✕ simgesine dokununca kapanır; dokunuş ateş sayılmaz, kip dokunmatikte kalır', async () => {
      const c0 = await p.evaluate(() => G.player.clip.cattleman);
      await tap('#touch [data-tb="satchel"]');
      await t.sleep(400);
      const open = await p.evaluate(() => ({ m: UI.isModal(), cls: UI.top() && UI.top().el.className, vis: Touch.vis, back: (document.querySelector('.modal [data-act="back"]') || {}).textContent }));
      t.ok(open.m && /satchel/.test(open.cls) && !open.vis, 'çanta açıldı, düğmeler gizlendi', open);
      t.ok(/✕/.test(open.back || ''), 'kapatma simgesi dokunmatik', open.back);
      await tap('.modal [data-act="back"]');
      await t.sleep(400);
      const r = await p.evaluate(() => ({ m: UI.isModal(), dev: Input.device, clip: G.player.clip.cattleman, vis: Touch.vis }));
      t.eq([r.m, r.dev, r.clip, r.vis], [false, 'touch', c0, true], 'kapandı, ateş edilmedi, düğmeler geri geldi');
    });

    await t.step('Etkileşim düğmesinde o an yapılacak iş yazar ve düğme parlar', async () => {
      await p.evaluate(() => { const P = G.player, h = G.horse; if (h) { h.x = P.x + 16; h.y = P.y; h.vx = h.vy = 0; } });
      await frames(8);
      const r = await p.evaluate(() => { const b = document.querySelector('#touch [data-tb="interact"]'); return { hint: UI.touchHint && UI.touchHint.e, lbl: b.querySelector('.tl').textContent, ctx: b.classList.contains('ctx'), horse: !!G.horse }; });
      if (!r.horse) return;
      t.ok(r.hint && r.lbl === r.hint.replace(/<[^>]*>/g, '').trim() && r.ctx, 'düğmede işin adı', r);
    });

    await t.step('dokunarak geniş radar ve atın diğer seçenekleri açılır', async () => {
      await tap('#touch [data-tb="radar"]'); await frames(3);
      t.ok(await p.evaluate(() => UI.hudX > 0), 'radar genişledi');
      await tap('#touch [data-tb="radar"]'); await frames(3);
      t.ok(await p.evaluate(() => !(UI.hudX > 0)), 'radar küçüldü');
      await p.evaluate(() => { const P = G.player, h = G.horse; h.x = P.x + 16; h.y = P.y; });
      await tap('#touch [data-tb="context"]'); await frames(4);
      t.ok(await p.evaluate(() => TH.menuLabels().length > 1 && !G.player.riding), 'ata binmeden seçenekler açıldı');
      await p.evaluate(() => UI.closeAll()); await frames(4);
    });

    await t.step('silah çarkı: dilime dokun seçer, ortaya dokun kuşanır; sekmeye dokun Eşyalar; dışarı dokun kapanır', async () => {
      await p.evaluate(() => { G.player.weapons.add('knife'); });
      await tap('#touch [data-tb="wheel"]');
      await frames(3);
      t.ok(await p.evaluate(() => G.wheelOpen && !Touch.vis), 'çark açık, düğmeler gizli');
      const pos = await p.evaluate(() => {
        const S = UI.wheelSlots(0), N = S.length, i = WHEEL_SLOTS.findIndex(sl => sl.w.includes('knife')), a = (i / N) * TAU - Math.PI / 2, r = 166 * (UI.wheelScale || 1);
        return { i, x: innerWidth / 2 + Math.cos(a) * r, y: innerHeight / 2 + Math.sin(a) * r };
      });
      await p.touchscreen.tap(pos.x, pos.y);
      await frames(3);
      t.eq(await p.evaluate(() => UI.wheelSelP[0]), pos.i, 'dokunulan dilim seçildi');
      await p.touchscreen.tap(W / 2, H / 2);
      await frames(4);
      const r = await p.evaluate(() => ({ open: G.wheelOpen, w: G.player.weapon }));
      t.eq(r, { open: false, w: 'knife' }, 'ortaya dokununca kapandı, bıçak kuşanıldı');
      await tap('#touch [data-tb="wheel"]');
      await frames(2);
      await tap('#wheel .wh-tabs span:last-of-type');
      t.eq(await p.evaluate(() => UI.wheelPage), 1, 'Eşyalar sekmesi');
      await p.touchscreen.tap(8, H - 8);
      await frames(4);
      t.eq(await p.evaluate(() => G.wheelOpen), false, 'dışarı dokununca kapandı');
    });

    await t.step('harita: düğmeyle açılır; kıstırınca yakınlaşır, dokunuş hedef koyar, basılı tutmak işaret adı sorar', async () => {
      await p.evaluate(() => G.setWaypoint(null));
      await tap('#touch [data-tb="map"]');
      await t.sleep(500);
      t.ok(await p.evaluate(() => UI.mapShown()), 'harita açık');
      const z0 = await p.evaluate(() => UI.map.zoom);
      await touch('touchStart', [[W / 2 - 40, H / 2, 1], [W / 2 + 40, H / 2, 2]]);
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[W / 2 - 40 - i * 12, H / 2, 1], [W / 2 + 40 + i * 12, H / 2, 2]]); await frames(1); }
      await touch('touchEnd', []);
      await frames(2);
      const z1 = await p.evaluate(() => UI.map.zoom);
      t.ok(z1 > z0 * 1.5, 'iki parmakla açınca yakınlaştı', { z0, z1 });
      await p.touchscreen.tap(W / 2 + 60, H / 2 + 30);
      await frames(3);
      t.ok(await p.evaluate(() => !!G.waypoint), 'dokunuş hedef koydu');
      await touch('touchStart', [[W / 2 - 80, H / 2 - 20, 4]]);
      await t.sleep(750);
      await touch('touchEnd', []);
      await t.sleep(300);
      const ask = await p.evaluate(() => !!document.querySelector('.modal .ask-in'));
      t.ok(ask, 'basılı tutunca işaret adı soruldu');
      await p.evaluate(() => UI.closeAll());
      await t.sleep(300);
      await frames(3);
    });

    await t.step('balık tutma: panele basılı tutunca olta gerilir, bırakınca atılır (tıklama ikinci basış sayılmaz); ✕ kapatır', async () => {
      const r0 = await p.evaluate(() => {
        const W = G.world, P = G.player, tw = W.towns[0];
        const wet = (x, y) => { const q = W.tileAtPx(x, y); return q === T.WATER || q === T.DEEP; };
        let best = null;
        for (let rr = 2; rr < 200 && !best; rr++) for (let dy = -rr; dy <= rr && !best; dy++) for (let dx = -rr; dx <= rr && !best; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
          const x = (tw.cx / TS | 0) + dx, y = (tw.cy / TS | 0) + dy;
          if (!W.inb(x, y) || wet(x * TS + 8, y * TS + 8) || W.blocked(x * TS + 8, y * TS + 8, 4)) continue;
          if (wet(x * TS + 24, y * TS + 8) && wet(x * TS + 40, y * TS + 8) && wet(x * TS + 56, y * TS + 8)) best = [x * TS + 8, y * TS + 8];
        }
        if (!best) return { none: true };
        TH.goto(best[0], best[1]); P.ang = 0; P.addItem('fishing_rod', 1);
        UI.startFishing();
        return { open: !!G.fishing, phase: G.fishing && G.fishing.st.phase };
      });
      if (r0.none) return;
      t.ok(r0.open && r0.phase === 'cast', 'balık paneli açık', r0);
      await frames(3);
      const c = await p.evaluate(() => { const e = document.querySelector('.fishing .f-msg') || document.querySelector('.fishing'); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await touch('touchStart', [[c[0], c[1], 5]]);
      await t.sleep(700);
      const pw = await p.evaluate(() => G.fishing.st.power);
      await touch('touchEnd', []);
      await t.sleep(400);
      const ph = await p.evaluate(() => G.fishing.st.phase);
      t.ok(pw > 0.3 && ph === 'wait', 'basılı tutunca güç doldu, bırakınca olta atıldı (erken çekilmedi)', { pw, ph });
      await tap('.fishing [data-act="back"]');
      await t.sleep(300);
      t.ok(await p.evaluate(() => !G.fishing && !UI.isModal()), '✕ ile kapandı');
    });

    await t.step('klavye kullanılınca düğmeler gizlenir, dokununca geri gelir', async () => {
      await p.keyboard.press('KeyX');
      await frames(3);
      const kb = await p.evaluate(() => ({ dev: Input.device, vis: Touch.vis, cls: document.body.classList.contains('touch') }));
      t.eq(kb, { dev: 'kb', vis: false, cls: false }, 'klavyede gizli');
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(3);
      t.ok(await p.evaluate(() => Input.device === 'touch' && Touch.vis), 'dokununca geri geldi');
    });

    await t.step('Kontroller ekranında Dokunmatik sekmesi; dik tutulunca yön uyarısı', async () => {
      const r = await p.evaluate(() => { UI.openControls(); const m = UI.top(); const o = { tab: m.tab, tabs: [...m.el.querySelectorAll('.tab')].map(e => e.textContent), n: m.el.querySelectorAll('.p-item').length }; UI.closeAll(); return o; });
      t.ok(r.tab === 2 && r.tabs.includes('Dokunmatik') && r.n >= 10, 'dokunmatik sekmesi açıldı ve dolu', r);
      // tam ekrandan çık (tarayıcı tam ekranda pencereyi boyutlandırmaz); ayar kapalı: yeniden istenmez
      await p.evaluate(() => { G.settings.fullscreen = false; if (document.fullscreenElement) return document.exitFullscreen(); });
      await t.sleep(300);
      await p.setViewportSize({ width: H, height: W });
      await t.sleep(200);
      t.eq(await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'flex', 'dikte uyarı görünür');
      await p.setViewportSize({ width: W, height: H });
      await t.sleep(200);
      t.eq(await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display), 'none', 'yatayda gizli');
    });

    await t.step('3B: fareyle oynarken dokununca kilit bırakılır, duraklamaz; bağlam kopunca çizici yeniden kurulur, ayar 3B kalır', async () => {
      await p.evaluate(() => { window.__d3Soft = true; G.settings.gfx = 2; G.applySettings(); UI.closeAll(); });
      await frames(4);
      const r0 = await p.evaluate(() => ({ ok: D3.state.ok, ren: !!D3.renderer }));
      t.ok(r0.ok && r0.ren, '3B açık', r0);
      // dokunmatik ekranlı dizüstü: klavye/fareyle oynarken (3B'de fare kilitli) ekrana dokununca kilit bırakılır, oyun
      // duraklamaz (kilidin bırakılması Esc sayılmaz), taklit fare hareketi cihazı klavyeye çevirmez
      await p.keyboard.press('KeyX');
      await frames(3);
      const lk = await p.evaluate(() => !!document.pointerLockElement);
      await p.touchscreen.tap(W * 0.5, H * 0.06);
      await frames(4);
      const r1 = await p.evaluate(() => ({ lock: !!document.pointerLockElement, dev: Input.device, modal: UI.isModal(), vis: Touch.vis }));
      if (lk) t.eq(r1, { lock: false, dev: 'touch', modal: false, vis: true }, 'dokununca kilit bırakıldı, duraklamadı, düğmeler görünür');
      else t.eq([r1.dev, r1.modal, r1.vis], ['touch', false, true], 'dokunmatik kipte, duraklamadı');
      await p.evaluate(() => { window.__oldRen = D3.renderer; D3.renderer.gl.getExtension('WEBGL_lose_context').loseContext(); });
      await frames(5);
      const r = await p.evaluate(() => ({ gfx: G.settings.gfx, ok: D3.state.ok, fresh: !!D3.renderer && D3.renderer !== window.__oldRen, lost: D3.state.lost, f0: D3.state.frames }));
      t.ok(r.gfx === 2 && r.ok && r.fresh && !r.lost, 'yeni çizici kuruldu, ayar 3B', r);
      await frames(3);
      t.ok(await p.evaluate((f0) => D3.state.frames > f0, r.f0), '3B kareler sürüyor');
    });
  },
};
