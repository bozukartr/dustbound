'use strict';
/* Dünya hep 3B çizilir (js/view3d.js): oyunun kendi yolu (window.__test2D yok). Ekran kartı olmasa da 3B açılır; eski çizim ayarı
   3B'ye döner; bir parçanın hatası yalnız o parçayı atlatır, bütün karenin hatası önceki kareyi bırakır; bağlam kaç kez koparsa
   kopsun 3B yeniden kurulur; çizici kurulamazsa oyun durur, kart çıkar, açılınca sürer. Eski çizim hiçbir durumda çalışmaz */
module.exports = {
  name: '3B: klasiğe hiç düşmez',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame({ real3D: true, viewport: { width: 700, height: 440 }, init: () => { try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ gfx: 1, gfxV: 1, gfxAuto: false, fullscreen: false })); } catch (e) {} } });
    const frames = (n) => p.evaluate((n) => new Promise(r => { const f0 = D3.state.frames, t0 = performance.now(); const f = () => (D3.state.frames >= f0 + n || performance.now() - t0 > 20000 ? r() : requestAnimationFrame(f)); f(); }), n);
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9;
      // eski çizim çalışırsa sayılır: Klasik parça ister (getChunk), Melez kendi çiziciyle çizer
      window.ESKI = 0; const h = HY.render; HY.render = function (...a) { ESKI++; return h.apply(this, a); }; const c = G.chunkArea; G.chunkArea = function (...a) { if (/render2D|G\.render|Object\.render/.test(new Error().stack) && !D3.on3D()) ESKI++; return c.apply(this, a); };
      window.DURUM = () => ({ gfx: G.settings.gfx, d3: D3.on3D(), hy: G.hy, eski: ESKI, f: D3.state.frames, hata: [...D3.faults.keys()] });
      window.SUS = (fn) => { const e = console.error; console.error = () => {}; return () => { console.error = e; }; };
    });
    await frames(6);

    await t.step('ekran kartı yokken de 3B açılır; Klasik kayıtlı ayar 3B olur; ayarda çizim yöntemi yok', async () => {
      const r = await p.evaluate(() => { const o = DURUM(); o.soft = D3.renderer.soft; o.ds = G.ds; G.settings.gfx = 1; G.applySettings(); o.g1 = G.settings.gfx; G.settings.gfx = 0; G.applySettings(); o.g0 = G.settings.gfx; o.hyOn = G.hybridOn(); UI.openSettings(3); o.row = !!document.querySelector('.st-row[data-k="gfx"]'); UI.closeAll(); return o; });
      t.ok(r.gfx === 2 && r.d3 && !r.hy && r.eski === 0 && r.f > 3, '3B çiziliyor', r); t.eq([r.g1, r.g0, r.hyOn, r.row], [2, 2, false, false], 'eski çizim seçilemez');
      if (r.soft) t.eq(r.ds, 1, 'yazılımda yarı çözünürlük'); t.eq(r.hata, [], 'hatasız');
    });

    await t.step('bir kasabalının çizimi hata verirse yalnız o atlanır; bütün kare hata verirse sonraki kareler 3B sürer', async () => {
      const r = await p.evaluate(async () => {
        const geri = SUS(), bek = (n) => new Promise(r => { let k = 0; const f = () => (++k > n ? r() : requestAnimationFrame(f)); f(); }), o = {}, P = G.player;
        const n = new NPC(P.x + 30, P.y, 'traveler', {}); G.addEnt(n); n.draw = () => { throw new Error('deneme-varlık'); }; const f0 = D3.state.frames; await bek(6); o.surdu = D3.state.frames > f0 + 2; n.remove = true;
        const mk = Blaze.begin; Blaze.begin = () => { throw new Error('deneme-kare'); }; const f1 = D3.state.frames; await bek(8); o.durdu = D3.state.frames === f1; Blaze.begin = mk; await bek(4); o.dondu = D3.state.frames > f1;
        const d = Juice.drawGlow; Juice.drawGlow = null; await bek(3); Juice.drawGlow = d;
        geri(); o.son = DURUM(); return o;
      });
      t.ok(r.surdu, 'öbürleri çizilir', r); t.ok(r.durdu && r.dondu, 'hata geçince 3B sürer', r); t.ok(r.son.d3 && r.son.gfx === 2 && r.son.eski === 0, 'klasik hiç çizilmedi', r.son);
      t.ok(r.son.hata.some(k => /deneme-varlık/.test(k)) && r.son.hata.some(k => /deneme-kare/.test(k)), 'hatalar kaydedildi', r.son.hata);
    });

    await t.step('ekran kartı bağlantısı arka arkaya altı kez koparsa hep 3B geri gelir', async () => {
      for (let i = 0; i < 6; i++) {
        await p.evaluate(() => { window.ESKIR = D3.renderer; D3.renderer.gl.getExtension('WEBGL_lose_context').loseContext(); });
        await p.waitForFunction(() => D3.renderer && D3.renderer !== ESKIR && !D3.state.lost, null, { timeout: 20000 }); await frames(2);
      }
      const r = await p.evaluate(() => DURUM()); t.ok(r.d3 && r.gfx === 2 && r.eski === 0, 'hâlâ 3B', r);
    });

    await t.step('çizici kurulamazsa oyun durur ve kart çıkar; açılınca kendiliğinden sürer', async () => {
      await p.evaluate(() => { window.GC = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : GC.call(this, k, ...a); }; D3.renderer.gl.getExtension('WEBGL_lose_context').loseContext(); });
      await p.waitForFunction(() => D3.down(), null, { timeout: 10000 }); const k0 = await p.evaluate(() => G.clock); await p.waitForSelector('#gl-down', { timeout: 15000 });
      const a = await p.evaluate((k) => ({ dur: G.clock === k, yazi: document.querySelector('#gl-down .gd-t').textContent, eski: ESKI }), k0); t.ok(a.dur && a.eski === 0 && /3B/.test(a.yazi), 'oyun bekliyor', a);
      await p.evaluate(() => { HTMLCanvasElement.prototype.getContext = GC; }); await p.waitForFunction(() => !D3.down() && !document.getElementById('gl-down'), null, { timeout: 15000 }); await frames(3);
      const b = await p.evaluate((k) => ({ ...DURUM(), sur: G.clock > k }), k0); t.ok(b.d3 && b.sur && b.eski === 0, 'kaldığı yerden sürüyor', b);
    });

    await t.step('harita, ekran boyu ve uygulamaya dönüş: hep 3B', async () => {
      const r = await p.evaluate(async () => {
        const bek = (ms) => new Promise(r => setTimeout(r, ms)), o = []; const bak = (ad) => { const d = DURUM(); o.push([ad, d.d3 && d.gfx === 2 && d.eski === 0 && !d.hy]); };
        UI.openMap(); await bek(500); bak('harita'); G.resize(); await bek(400); bak('haritada boy'); UI.closeAll(); await bek(300); bak('kapandı'); document.dispatchEvent(new Event('visibilitychange')); await bek(300); bak('uygulamaya dönüş'); UI.closeAll(); return o;
      });
      t.ok(r.every(x => x[1]), 'hep 3B', r);
    });
  },
};
