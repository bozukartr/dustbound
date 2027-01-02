'use strict';
/* Binaların gelişmesi (js/bldlook.js, js/devworld.js): kasabaların başlangıçtaki çeşitliliği; büyüyen kasabada yıl içinde
   iskele kurulur, oyuncu bakmıyorken bina bir seviye yükselir; çalışma kayda girer; oyuncu kendi dükkânını parayla
   geliştirir; her tür ve seviye 3B'de hatasız kurulur, çarpışma değişmez */
module.exports = {
  name: 'Binaların gelişmesi',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; window.__far = () => { const s = TH.openSpot(300 * TS, 300 * TS) || [300 * TS, 300 * TS]; TH.goto(s[0], s[1]); }; window.__tick = (n = 1) => { for (let i = 0; i < n; i++) G.devTick(); }; });

    await t.step('başlangıç: küçük kasaba ahşap, büyük kasabada boyalı ve tuğla, şehirde iki katlı binalar; tür sınırı aşılmaz', async () => {
      const r = await p.evaluate(() => {
        const avg = (id) => { const B = TH.town(id).buildings.filter(b => bLvCap(b.type) > 2 && !G.devMine(b)); return B.reduce((a, b) => a + bLv(b), 0) / B.length; };
        const all = G.world.towns.flatMap(q => q.buildings); return { s: avg('dustcreek'), m: avg('harlow'), l: avg('stclement'), kinds: [...new Set(TH.town('harlow').buildings.map(bLv))].sort(), cap: all.every(b => bLv(b) <= bLvCap(b.type)), city: TH.town('stclement').buildings.filter(b => bLvCap(b.type) > 2 && !G.devMine(b)).every(b => bLv(b) >= 3), none: all.every(b => b.dkey !== undefined || b.face === undefined) };
      });
      t.ok(r.s < r.m && r.m < r.l && r.s < 1.7, 'kasabanın büyüklüğüyle artar', r); t.ok(r.kinds.length >= 3 && r.cap && r.city && r.none, 'çeşitlilik ve sınırlar', r);
    });

    await t.step('büyüyen kasabada yıl içinde iskele kurulur, birkaç gün sonra seviye bir yükselir; oyuncu bakarken değişmez', async () => {
      const r = await p.evaluate(() => {
        const T = TH.town('harlow'), s = G.dev.towns.harlow, out = {}; __far(); s.tier = 3; s.prog = 0.4; s.pk = 3.4;
        const lv0 = new Map(T.buildings.map(b => [b, bLv(b)])), solid = G.world.solid.slice(); G.devTownYear(T, G.dev.y, { tier: 3, prog: 0.4, ghost: false, pk: 3.4 });
        const L = Object.entries(G.dev.wip).map(([k, w]) => [G.bByKey(k), w]).filter(([b]) => b.town === 'harlow'); out.n = L.length; out.max = Math.ceil(T.buildings.length * 0.15); out.one = L.every(([b, w]) => w[2] === lv0.get(b) + 1 && w[1] > w[0]);
        const [b, w] = L[0], day = G.clock; TH.goto(b.door.x, b.door.y + 30); G.cam.x = G.player.x; G.cam.y = G.player.y; G.clock = (w[0]) * 1440 + 720; __tick(); out.seen0 = !b.wip && w[0] > 0 || w[0] === 0 && !b.wip; __far(); G.cam.x = G.player.x; G.cam.y = G.player.y; __tick(); out.wip = !!b.wip;
        TH.goto(b.door.x, b.door.y + 30); G.cam.x = G.player.x; G.cam.y = G.player.y; G.clock = w[1] * 1440 + 720; __tick(); out.stay = !!b.wip && bLv(b) === lv0.get(b);
        __far(); G.cam.x = G.player.x; G.cam.y = G.player.y; __tick(); out.up = !b.wip && bLv(b) === w[2]; let d = 0; for (let i = 0; i < solid.length; i++) if (solid[i] !== G.world.solid[i]) d++; out.solid = d; out.log = G.dev.log.some(e => e.k === 'rise'); G.clock = day; return out;
      });
      t.ok(r.n >= 1 && r.n <= Math.max(2, r.max) && r.one, 'her yıl birkaç bina, birer seviye', r); t.ok(r.seen0 && r.wip, 'iskele görünmeden kurulur', r); t.ok(r.stay && r.up, 'bakarken bekler, uzaklaşınca biter', r);
    });

    await t.step('kayıt: süren çalışma ve seviyeler aynı döner; seviyeyi bilmeyen eski kayıt da açılır', async () => {
      const r = await p.evaluate(async () => {
        __far(); for (const q of G.world.buildings) delete q.wip; G.dev.wip = {}; const b = TH.town('harlow').buildings.find(q => bLv(q) < bLvCap(q.type) && !G.dev.wip[G.bKey(q)]), id = b.id; G.devWork(b, bLv(b) + 1, 0); __tick(); const sig = () => G.world.buildings.map(q => bLv(q) + (q.wip ? 'w' : '')).join(); const a = sig(), w0 = !!b.wip; G.saveGame(true, 'manual'); await G.loadGame(G.slot, 'manual'); const same = sig() === a, w1 = !!G.world.buildings[id].wip;
        const D = G.saveDev(); delete D.wip; D.face = { [G.bKey(G.world.buildings[id])]: 1 }; const s = G.saveDev; G.saveDev = () => D; G.saveGame(true, 'manual'); G.saveDev = s; const ok = await G.loadGame(G.slot, 'manual'); return { w0, same, w1, ok, old: bLv(G.world.buildings[id]), wip: Object.keys(G.dev.wip).length };
      });
      t.ok(r.w0 && r.same && r.w1, 'iskele ve seviyeler', r); t.ok(r.ok && r.old === 1 && r.wip === 0, 'eski kayıt', r);
    });

    await t.step('kendi dükkânın: parayla bir seviye, iskele, süre; küçük kasabada sınır; müşteri artar', async () => {
      const r = await p.evaluate(() => {
        UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; const out = {}, b = TH.town('dustcreek').buildings.find(q => q.type === 'general' || q.type === 'saloon'); b.face = 1; G.biz.push(G.bizNew({ bid: b.id, type: b.type, town: b.town })); const z = G.bizOf(b); TH.goto(b.door.x, b.door.y + 12); G.player.money = 0;
        out.poor = G.bizRaise(z); G.player.money = 5000; const I = G.bizRaiseInfo(z); out.price = I.price; UI.openBuilding(b); out.menu = TH.menuLabels().filter(x => /Binayı Geliştir/.test(x)); TH.clickItem(/Binayı Geliştir/); out.ask = UI.top() && UI.top().el.textContent; TH.clickItem(/Başlat/) || 0; const btn = [...document.querySelectorAll('button')].find(q => /Başlat/.test(q.textContent)); if (!b.wip && btn) btn.click(); UI.closeAll();
        out.wip = !!b.wip; out.paid = 5000 - G.player.money; out.busy = G.bizRaiseInfo(z).why; const w = G.dev.wip[G.bKey(b)], p0 = G.bizPull(z).parts.find(q => q[0] === 'bld')[1], c = G.clock; __far(); G.cam.x = G.player.x; G.cam.y = G.player.y; G.clock = w[1] * 1440 + 600; __tick(); z.ver = (z.ver || 0) + 1;
        out.lv = bLv(b); out.pull = [p0, G.bizPull(z).parts.find(q => q[0] === 'bld')[1]]; out.feed = TH.feeds.some(f => /çalışma bitti/.test(f)); G.devSetFace(b, 3); out.cap = G.bizRaiseInfo(z).why; G.devTownYear(TH.town('dustcreek'), G.dev.y, { tier: 4, prog: 0.9, ghost: false, pk: 4.9 }); out.own = !G.dev.wip[G.bKey(b)]; G.clock = c; return out;
      });
      t.ok(!r.poor && r.menu.length === 1 && r.price > 0 && r.paid === r.price && r.wip, 'para öder, iskele hemen kurulur', r); t.ok(/sürüyor/.test(r.busy) && r.lv === 2 && r.pull[1] > r.pull[0] && r.feed, 'süre dolunca yükselir, müşteri artar', r); t.ok(/kasaba büyümeli/.test(r.cap) && r.own, 'kasaba sınırı; kasaba oyuncunun dükkânına dokunmaz', r);
    });

    await t.step('her tür ve seviye 3B\'de kurulur: katlar, tabela, tahta perde, iskele; köşe sayısı sınırda (fabrika dörtte bir fazla olabilir)', async () => {
      const q = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } });
      const r = await q.evaluate(() => {
        const gl = D3.renderer.gl, W = G.world, seen = new Map(), out = { n: 0, big: 0, H: {}, bad: [] }; for (const t of W.towns) for (const b of t.buildings) if (!seen.has(b.type)) seen.set(b.type, b);
        for (const [ty, b] of seen) { const f = b.face; for (const st of [0, 1, 2, 3, 4, 5, 'shut', 'wip']) { b.shut = st === 'shut' || undefined; b.wip = st === 'wip' || undefined; if (typeof st === 'number') b.face = st; try { const R = D3.buildingPart(gl, W, b), v = R.mesh.vcount || R.mesh.count || R.mesh.n || 0; out.n++; out.big = Math.max(out.big, ty === 'armsworks' ? v * 0.8 : v); if (ty === 'general') out.H[st] = R.Hw; if (b.def.sign && ty !== 'church' && ty !== 'house' && signOf(b) && !R.sign) out.bad.push(ty + st + ' tabela'); if (R.mesh.dispose) R.mesh.dispose(); } catch (e) { out.bad.push(ty + st + ' ' + e.message); } } b.face = f; delete b.shut; delete b.wip; }
        out.gl = gl.getError(); return out;
      });
      t.eq(r.bad, [], 'hatasız'); t.ok(r.n > 120 && !r.gl, 'bütün türler', r); t.ok(r.H[3] < r.H[4] && r.H[4] < r.H[5] && r.H[1] === r.H[2], 'katlar', r.H); t.ok(r.big < 65000, 'köşe sayısı', r.big);
    }, { page: p });
  },
};
