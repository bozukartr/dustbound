'use strict';
/* Otomobil çağında genişleyen yollar (js/roadwide.js): 1912'den önce hiçbir yol değişmez; sonra gelişmiş kasabalardan başlayarak
   sokaklar, büyük kasabaları bağlayanlardan başlayarak kır yolları iki yana birer karo açılır; lamba, duvar ve kapı yolda kalmaz;
   görünen kasaba ve yakındaki yol bekler; kayıtta aynı kalır; genişlemeden önceki kayıt yüklenince yetişir; araç şeridi açılır */
module.exports = {
  name: 'Otomobil çağında genişleyen yollar', timeout: 240000,
  async run(t) {
    const p = await t.newGame(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      window.YW = { far() { const s = TH.openSpot(300 * TS, 300 * TS); TH.goto(s[0], s[1]); },
        to(y) { for (let k = G.dev.y + 1; k <= y; k++) { G.devYear(k); G.devFlush(true); } },
        kir() { let n = 0; for (let i = 0; i < G.world.tile.length; i++) if (G.world.tile[i] === T.ROAD && !(G.world.flags[i] & 4)) n++; return n; },
        // sokağın dar yerlerinin payı: yatay, düşey ve çapraz en kısa boy
        dar(id, w) { const K = TH.town(id)._dv, S = new Set(K.st), run = (i, d) => { let n = 1; for (let j = i + d; S.has(j); j += d) n++; for (let j = i - d; S.has(j); j -= d) n++; return n; }; let n = 0; for (const i of K.st) if (Math.min(run(i, 1), run(i, WW), run(i, WW + 1) * 1.4, run(i, WW - 1) * 1.4) < w) n++; return n / K.st.length; } };
      // direği olmayan sokak lambası ışıkları (haritada birkaç yerde baştan var: sayısı artmamalı)
      YW.sahipsiz = () => { const W = G.world, L = []; for (const l of W.lights) if (l.type === 'lamp' && W.townAt(l.x, l.y, 4)) { const o = W.obj[(l.y >> 4) * WW + (l.x >> 4)]; if (o !== O.LAMP && o !== O.ELAMP) L.push([l.x, l.y, o].join(' ')); } return L; };
      YW.l0 = YW.sahipsiz(); YW.far(); YW.k0 = YW.kir(); YW.d0 = YW.dar('harlow', 4); YW.n0 = TH.town('harlow')._dv.st.length;
    });

    await t.step('1912\'den önce yollar aynıdır; sonra önce gelişmiş kasabalar ve onları bağlayan yollar genişler', async () => {
      const r = await p.evaluate(() => { const L = []; for (const y of [1911, 1917, 1921, 1927]) { YW.to(y); L.push([y, G.world.towns.filter(q => q._wide).length, YW.kir()]); } return { L, k0: YW.k0, city: !!TH.town('stclement')._wide }; });
      t.eq(r.L[0].slice(1), [0, r.k0], '1911: değişiklik yok'); t.ok(r.L[1][1] >= 1 && r.L[1][1] < r.L[3][1], 'kasabalar sırayla', r.L); t.ok(r.city, 'önce şehir');
      t.ok(r.L[1][2] > r.k0 && r.L[2][2] > r.L[1][2] && r.L[3][2] > r.k0 * 1.5, 'kır yolları sırayla ve belirgin genişler', r);
    });

    await t.step('kasabanın dar sokakları iki şeritli olur; yolda lamba, direk ve bina kalmaz, kaldırım yola bitişiktir', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, out = { dar0: YW.d0, dar: YW.dar('harlow', 4), n0: YW.n0, n: TH.town('harlow')._dv.st.length, bad: [], walk: [], lamp: [] };
        for (const q of W.towns) { if (!q._wide) continue; const S = new Set(q._dv.st); for (const i of q._dv.st) { const o = W.obj[i]; if (o === O.LAMP || o === O.ELAMP || o === O.UPOLE || (W.flags[i] & 8) || !(W.tile[i] === T.ROAD || isStoneT(W.tile[i]))) out.bad.push([q.id, i % WW, (i / WW) | 0, o]); } for (const i of q._dv.sw) if (S.has(i)) out.walk.push(i); }
        out.lamp = YW.sahipsiz().filter(k => !YW.l0.includes(k)); return out;
      });
      t.ok(r.dar0 > 0.3 && r.dar < r.dar0 * 0.35, 'dar sokakların payı düştü', r); t.ok(r.n > r.n0 * 1.35, 'sokak alanı büyüdü', r); t.eq(r.bad, [], 'yolda engel yok'); t.eq(r.walk, [], 'kaldırım yolun dışında'); t.eq(r.lamp, [], 'her sokak lambasının ışığı direğinde');
    });

    await t.step('görünen kasaba ve oyuncunun yakınındaki yol bekler, uzaklaşınca açılır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, d = TH.town('harlow'), out = {}; G.dev.ops = G.dev.ops.filter(o => !(o[0] === 'w' && o[1] === 'harlow')); d._wide = false; TH.goto(d.spawn.x, d.spawn.y); G.roadTick(); out.wait = !d._wide; YW.far(); G.roadTick(); out.done = !!d._wide;
        const rd = W.roads.findIndex((q, k) => G.roadSides()[k].length > 400), L = G.roadSides()[rd]; for (const i of L) if (W.tile[i] === T.ROAD) W.tile[i] = T.GRASS; W._rw.todo = L.slice(); const m = L[L.length >> 1]; TH.goto((m % WW) * TS + 8, ((m / WW) | 0) * TS + 8);
        for (let k = 0; k < 20; k++) G.roadSync(false); out.near = W.tile[m] === T.GRASS && W._rw.todo.length > 0 && W._rw.todo.length < L.length; YW.far(); for (let k = 0; k < 20; k++) G.roadSync(false); out.open = W.tile[m] === T.ROAD && W._rw.todo.length === 0; return out;
      });
      t.eq(r, { wait: true, done: true, near: true, open: true }, 'bekleme ve açılma');
    });

    await t.step('kayıt ve yükleme: yollar birebir aynı; genişlemeden önceki kayıt yüklenince yetişir', async () => {
      const r = await p.evaluate(async () => {
        const H = () => { let h = 7; const W = G.world; for (const A of [W.tile, W.obj, W.solid]) for (let i = 0; i < A.length; i++) h = Math.imul(h ^ A[i], 16777619); return h >>> 0; };
        // bu sınamanın elle bozduğu kasaba yeniden kurulsun
        G.saveGame(); await G.loadGame(G.slot, 'manual'); YW.far(); const a = H(), n = TH.town('harlow')._dv.st.length; G.saveGame(); await G.loadGame(G.slot, 'manual'); const b = H();
        const size = JSON.stringify(G.dev.ops.filter(o => o[0] === 'w')).length; G.dev.ops = G.dev.ops.filter(o => o[0] !== 'w'); G.saveGame(); await G.loadGame(G.slot, 'manual'); return { same: a === b, size, wide: G.world.towns.filter(q => q._wide).length, all: G.world.towns.filter(q => G.roadWideWant(q, G.dev.y, G.dev.towns[q.id])).length, n, n2: TH.town('harlow')._dv.st.length, kir: YW.kir() / YW.k0 };
      });
      t.ok(r.same, 'aynı dünya', r); t.ok(r.size < 60000, 'kayıtta az yer tutar', r.size); t.ok(r.wide >= r.all - 1 && r.n2 > r.n * 0.9 && r.kir > 1.5, 'eski kayıtta yollar yetişti', r);
    });

    await t.step('genişlemiş yolda gidiş ve geliş şeritleri arası açılır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, L = G.roadSides(), k = L.findIndex(q => q.length > 400), P = W.roads[k].pts; let best = null; for (let i = 20; i < P.length - 20 && !best; i++) { const a = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), ok = [-34, -20, 0, 20, 34].every(o => W.tileAtPx(P[i][0] - Math.sin(a) * o, P[i][1] + Math.cos(a) * o) === T.ROAD); if (ok) best = [P[i][0], P[i][1], a]; }
        const w = {}, f = (o) => { let v = 0; for (let i = 0; i < 90; i++) v = G.roadLane(o, 10, best[0], best[1], best[2], 1 / 30); return v; }; const dar = {}; const tile = W.tileAtPx; W.tileAtPx = () => T.GRASS; const n = f(dar); delete W.tileAtPx; if (W.tileAtPx !== tile) W.tileAtPx = tile; return { wide: f(w), narrow: n, best: !!best };
      });
      t.ok(r.best && r.wide >= 16 && r.narrow === 10, 'geniş yolda şerit dışa açılır', r); t.eq(errs, [], 'sayfa hatası yok');
    });
  },
};
