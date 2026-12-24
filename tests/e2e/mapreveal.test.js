'use strict';
/* Haritanın açılması: yürüdükçe geniş bir alan açılır, kıyısı yumuşak ve düzensizdir (kare kare değil), eski kayıtlarda
   dar açılmış yollar bugünkü genişliğe gelir, yeni kayıt olduğu gibi yüklenir */
module.exports = {
  name: 'Haritada keşif',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; window.CELL = (x, y) => G.reveal[((y / TS / 4) | 0) * FW + ((x / TS / 4) | 0)]; window.ALPHA = (x, y, e) => (e ? G.fogEdgeCtx : G.fogCtx).getImageData((x / TS / 4) | 0, (y / TS / 4) | 0, 1, 1).data[3]; });

    await t.step('yürürken çevrede geniş bir alan açılır; at üstünde daha da geniş', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = WW * TS, X = W * 0.3, Y = W * 0.62; G.reveal.fill(0); G.rebuildFog();
        TH.goto(X, Y); G.alt = 0; G.discoverUpdate(); let on = 0; while (on < 3000 && CELL(X + on, Y)) on += 16;
        const o = { on, far: CELL(X + 1300, Y), v: G.fogVer };
        o.mid = ALPHA(X, Y); o.out = ALPHA(X + 1800, Y);
        // kıyı: örtü bir hücrede açılıp kapanmaz, ara tonlardan geçer; boya kenarda koyulaşır
        let soft = 0, edge = 0; for (let d = 300; d < 1500; d += 64) { const a = ALPHA(X + d, Y); if (a > 10 && a < 245) soft++; edge = Math.max(edge, ALPHA(X + d, Y, 1)); }
        o.soft = soft; o.edge = edge;
        // düzensiz kıyı: merkezden dışa örtünün yarıya indiği uzaklık her yönde aynı değil
        const ds = []; for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; let d = 200; while (d < 1600 && ALPHA(X + Math.cos(a) * d, Y + Math.sin(a) * d) < 128) d += 32; ds.push(d); }
        o.range = Math.max(...ds) - Math.min(...ds);
        return o;
      });
      t.ok(r.on > 820 && r.on < 1000 && !r.far, 'yarıçap ~900 piksel (eskiden 150)', r);
      t.eq([r.mid, r.out], [0, 255], 'ortası açık, uzağı kapalı');
      t.ok(r.soft >= 3 && r.edge > 60, 'kıyı yumuşak, kenarı koyu', r); t.ok(r.range > 90, 'kıyı daire değil, düzensiz', r);
    });

    await t.step('eski kayıt: dar açılmış yol genişler; yeni kayıt olduğu gibi kalır; örtüyü boyamak kısa sürer', async () => {
      const r = await p.evaluate(async () => {
        const n = () => { let k = 0; for (const v of G.reveal) k += v; return k; }, W = WW * TS, o = {};
        G.reveal.fill(0); for (let i = 0; i < 60; i++) G.revealAt(W * 0.3 + i * 60, W * 0.62, 150);
        const t0 = performance.now(); G.rebuildFog(); o.ms = Math.round(performance.now() - t0);
        TH.goto(W * 0.3, W * 0.62); G.saveGame(true); o.n0 = n(); const key = slotKey(G.slot, 'auto');
        await G.loadGame(G.slot, 'auto'); o.same = Math.abs(n() - o.n0);
        const d = JSON.parse(Platform.get(key)); delete d.sight; Platform.set(key, JSON.stringify(d));
        const du = G.discoverUpdate; G.discoverUpdate = () => {}; await G.loadGame(G.slot, 'auto'); o.wide = n(); const x = W * 0.3 + 1800; let up = 0; while (up < 2000 && CELL(x, W * 0.62 - up)) up += 16; o.up = up; G.discoverUpdate = du;
        return o;
      });
      t.ok(r.same < 900, 'yeni kayıt genişlemez (yalnız oyuncunun çevresi açılır)', r); t.ok(r.up > 780 && r.up < 1050, 'eski yol bugünkü görüş kadar geniş', r);
      t.ok(r.ms < 1500, 'bütün örtü kısa sürede boyanır', r.ms);
    });

    await t.step('harita ve radar hatasız çizilir', async () => {
      const r = await p.evaluate(async () => { UI.openMap(G.player.x, G.player.y); UI.drawMap(); await new Promise(f => setTimeout(f, 300)); const L = UI.fogLayer; const o = { w: L.width > 100, dirty: L._k !== undefined }; UI.closeAll && UI.closeAll(); if (UI.closeMap) UI.closeMap(); return o; });
      t.ok(r.w && r.dirty, 'örtü katmanı kuruldu', r);
    });
  },
};
