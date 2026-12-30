'use strict';
/* Otomobilin benzini ve benzin istasyonları (js/fuel.js): yol aldıkça azalır, gaza basınca daha çok; bitince motor susar, araba durur;
   pompada parası kadar dolar; bidon yolda kalan arabaya boşaltılır; istasyonlar 1912'den sonra kasaba kasaba açılır; benzin ve
   pompalar kayıtta kalır, önceki kayıtlar yetişir */
module.exports = {
  name: 'Benzin ve benzin istasyonları', timeout: 240000,
  async run(t) {
    const p = await t.newGame(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.frame = () => {};
      window.BZ = {
        feed: [], to(y) { const s = TH.openSpot(300 * TS, 300 * TS); TH.goto(s[0], s[1]); G.clock = (y - START_YEAR) * G.dpy * 1440 + 10 * 60; for (let k = G.dev.y + 1; k <= y; k++) { G.devYear(k); G.devFlush(true); } },
        car(x, y, a = 0) { const P = G.player; if (P.riding) { P.dismount(true); P.mountAnim = null; } TH.goto(x, y); TH.clearNpcs(); if (!G.myCar) G.spawnMyCar(x, y, a); const w = G.myCar; Object.assign(w, { x, y, ang: a, spd: 0, vf: 0, vs: 0, yawV: 0 }); w.trail(true); P.mount(w, true); P.mountAnim = null; return w; },
        // düz ve açık yerde n saniye sür
        sur(n, boost) { const w = G.player.riding; for (let i = 0; i < n * 30; i++) { w.spd = w.vf = boost ? 165 : 95; G.fuelBurn(w, 1 / 30, boost); } return w.fuel; },
        kiyi(q) { const W = G.world, yol = (x, y) => { const T_ = W.tileAtPx(x, y); return T_ === T.ROAD || isStoneT(T_) && T_ !== T.PAVE; }; for (const [dx, dy, a] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]]) for (const m of [26, 34, 42]) if (yol(q.x + dx * m, q.y + dy * m)) return [q.x + dx * m, q.y + dy * m, a]; return null; },
      };
      const f = UI.feed; UI.feed = function (s) { BZ.feed.push(String(s)); return f.apply(this, arguments); };
    });

    await t.step('benzin yol aldıkça azalır, gaza basınca daha çok; azalınca bir kez uyarır, bitince motor susar ve araba durur', async () => {
      const r = await p.evaluate(() => {
        const s = TH.openSpot(undefined, undefined, 200), w = BZ.car(s[0], s[1]), out = {}; out.dolu = G.fuelOf(w); w.fuel = 1; out.a = 1 - BZ.sur(10, false); w.fuel = 1; out.b = 1 - BZ.sur(10, true); out.menzil = Math.round(95 * 10 / out.a);
        BZ.feed.length = 0; w.fuel = 0.21; BZ.sur(12, true); out.az = BZ.feed.filter(x => /azaldı/.test(x)).length; w.fuel = 0.002; BZ.sur(4, true); out.bit = BZ.feed.filter(x => /bitti/.test(x)).length; out.f = w.fuel;
        let ses = 0; const e = Audio_.engineTick; Audio_.engineTick = () => { ses++; }; const wasd = () => { const P = G.player; P.updateCar(1 / 30, { x: 0, y: -1, m: 1, kb: true }); };
        Object.assign(w, { spd: 95, vf: 95, vs: 0 }); for (let i = 0; i < 150; i++) wasd(); out.dur = Math.round(w.spd); out.ses0 = ses; w.fuel = 1; for (let i = 0; i < 60; i++) wasd(); out.git = Math.round(w.spd); out.ses1 = ses; Audio_.engineTick = e;
        const npc = G.motorize(new Wagon(G.world.roads[0], 5, 1, false)); out.npc = npc.fuel === undefined; UI.update(0.1); out.hud = !document.querySelector('#car-cores').classList.contains('hidden'); out.at = document.querySelector('#horse-cores').classList.contains('hidden'); return out;
      });
      t.eq(r.dolu, 1, 'araban dolu gelir'); t.ok(r.a > 0.015 && r.b > r.a * 1.9, 'gaz daha çok yakar', r); t.ok(r.menzil > 30000 && r.menzil < 60000, 'bir depo birkaç kasaba arasına yeter', r);
      t.eq([r.az, r.bit, r.f], [1, 1, 0], 'birer uyarı'); t.ok(r.dur === 0 && r.ses0 === 0, 'benzinsiz araba durur, motor susar', r); t.ok(r.git > 40 && r.ses1 > 0, 'benzin gelince yürür', r); t.ok(r.npc && r.hud && r.at, 'kasabalıya karışılmaz; madalyon görünür, atınki gizlenir', r);
    });

    await t.step('istasyonlar 1912\'den sonra önce gelişmiş kasabalara; pompa yolun kıyısında, kapı önünde değil; görünen kasaba bekler', async () => {
      const r = await p.evaluate(() => {
        const out = { L: [] }; for (const y of [1911, 1912, 1917, 1927]) { BZ.to(y); out.L.push([y, G.world.towns.filter(q => G.world.pumps && G.world.pumps.some(k => k.t === q)).length]); }
        const W = G.world, all = W.towns.filter(q => !G.dev.towns[q.id].ghost && !q.fd); out.all = all.length; out.bina = all.filter(q => q.buildings.some(b => b.type === 'gas')).length; out.kapi = []; out.kiyi = [];
        for (const q of W.pumps) { if (W.obj[q.i] !== O.GASPUMP) out.kapi.push('yok ' + q.t.id); for (const b of q.t.buildings) if (Math.abs(b.doorI % WW - q.i % WW) <= 1 && ((q.i / WW) | 0) >= b.y + b.h && ((q.i / WW) | 0) <= b.y + b.h + 3) out.kapi.push(q.t.id); if (!BZ.kiyi(q)) out.kiyi.push(q.t.id); }
        const h = TH.town('harlow'); G.dev.ops = G.dev.ops.filter(o => !(o[0] === 'g' && o[1] === 'harlow')); for (const q of W.pumps.filter(q => q.t === h)) W.obj[q.i] = 0; W.pumps = W.pumps.filter(q => q.t !== h); h._gas = false;
        TH.goto(h.spawn.x, h.spawn.y); G.fuelSync(false); out.bekle = !h._gas; const s = TH.openSpot(300 * TS, 300 * TS); TH.goto(s[0], s[1]); G.fuelSync(false); out.acildi = !!h._gas && W.pumps.some(q => q.t === h); return out;
      });
      t.eq(r.L[0][1], 0, '1911: yok'); t.ok(r.L[1][1] >= 1 && r.L[1][1] < r.L[2][1] && r.L[2][1] <= r.L[3][1], 'sırayla', r.L); t.eq(r.L[3][1], r.all, '1927: her kasabada pompa'); t.ok(r.bina >= r.all - 2, 'kasabalarda istasyon binası', r);
      t.eq(r.kapi, [], 'kapı önünde pompa yok'); t.eq(r.kiyi, [], 'her pompanın yanından yol geçer'); t.ok(r.bekle && r.acildi, 'görünen kasaba bekler', r);
    });

    await t.step('pompanın yanında E depoyu doldurur, dolan kadarı ödenir; parası yetmeyen parası kadar alır; araba yürürse yarım kalır', async () => {
      const r = await p.evaluate(() => {
        const out = {}, q = G.world.pumps[0], [x, y, a] = BZ.kiyi(q), w = BZ.car(x, y, a), P = G.player, ak = () => { const it = G.findInteraction(); return it ? it.actions.map(k => k.n) : []; }, dol = (n) => { G.findInteraction().actions[0].fn(); for (let i = 0; i < n * 30; i++) G.fuelTick(1 / 30); };
        w.fuel = 0.25; P.money = 50; out.ak = ak(); const c = G.fuelCost(w); dol(4); out.f = w.fuel; out.odeme = Math.abs(50 - P.money - c) < 0.02; out.dolu = ak();
        w.fuel = 0; P.money = G.fuelPrice() / 4; dol(4); out.az = +w.fuel.toFixed(2); out.para = +P.money.toFixed(2);
        w.fuel = 0; P.money = 50; dol(1); w.x += 60; G.fuelTick(1 / 30); out.yarim = w.fuel > 0.2 && w.fuel < 0.4 && !G._fill && P.money < 50; w.x -= 60; w.trail(true);
        // yaya: pompadan bidon, arabaya boşaltma
        P.dismount(true); P.mountAnim = null; P.x = q.x; P.y = q.y; const acts = G.fuelPumpActs(q.x, q.y); out.pompa = acts.map(k => k.n); acts[acts.length - 1].fn(); out.bidon = P.count('gascan'); w.fuel = 0; const L = []; G.wagonActions(w, (x1, y1, l, A) => L.push(...A)); out.araba = L.map(k => k.n); L.find(k => k.n === Tr('Bidonu Boşalt')).fn(); out.sonra = [w.fuel, P.count('gascan')];
        const S = G.dev.towns[q.t.id]; S.ghost = true; out.kuru = G.fuelPumpActs(q.x, q.y).map(k => k.n); S.ghost = false; return out;
      });
      t.ok(/Depoyu Doldur/.test(r.ak[0]) && r.ak[1] === 'İn', 'doldurma önce, inme basılı tutunca', r.ak); t.ok(r.f === 1 && r.odeme && r.dolu[0] === 'İn', 'doldu ve ödendi', r); t.eq([r.az, r.para], [0.25, 0], 'parası kadar'); t.ok(r.yarim, 'araba yürüyünce hortum çıkar');
      t.ok(/Depoyu Doldur/.test(r.pompa[0]) && /Bidon Al/.test(r.pompa[1]) && r.bidon === 1, 'pompada bidon', r); t.ok(r.araba.indexOf('Bidonu Boşalt') < r.araba.indexOf('Arabayı Sür') && r.araba.includes('Bidonu Boşalt'), 'deposu boşsa bidon önce', r.araba); t.eq(r.sonra, [0.4, 0], 'bidon'); t.eq(r.kuru, ['İncele'], 'boşalan kasabada pompa boş');
    });

    await t.step('bidon otomobil çağında satılır; seyis arabayı az benzinle getirir; istasyon yaptırmak otomobil çağında', async () => {
      const r = await p.evaluate(() => {
        const out = {}, sat = (y) => { G.clock = (y - START_YEAR) * G.dpy * 1440 + 10 * 60; UI.closeAll(); UI.openShop('general', TH.town('harlow').buildings.find(b => b.type === 'general')); const v = TH.menuLabels().includes('Benzin Bidonu'); UI.closeAll(); return v; };
        out.sat = [sat(1905), sat(1920)]; G.player.money = 50; const w = G.myCar; w.fuel = 0; G.fetchCar(G.world.buildings.find(b => b.type === 'stable' && !b.shut)); out.seyis = w.fuel; w.fuel = 0.6; G.fetchCar(G.world.buildings.find(b => b.type === 'stable' && !b.shut)); out.seyis2 = w.fuel;
        out.kur = [1905, 1920].map(year => G.fndTypes.call({ fnd: { k: 'farm' }, year }).includes('gas')); return out;
      });
      t.eq(r, { sat: [false, true], seyis: 0.15, seyis2: 0.6, kur: [false, true] }, 'satış, seyis, kasaba kurma');
    });

    await t.step('istasyon işletme olarak alınır ya da arsaya kurulur: kendi pompandan ücretsiz, deponun benzininden dolar; mal ve arsa 1912\'den önce çıkmaz', async () => {
      const r = await p.evaluate(() => {
        const out = {}, W = G.world, y = (n) => { G.clock = (n - START_YEAR) * G.dpy * 1440 + 10 * 60; }; const wh = W.buildings.find(b => b.type === 'warehouse' && !b.shut), lot = W.lots.find(l => l.w >= 8 && l.h >= 6);
        y(1905); out.once = [G.goodsAt(wh).some(q => q.g === 'fuel'), G.lotTypes(lot).includes('gas'), G.whProds().some(q => q.good === 'fuel')]; y(1928); out.sonra = [G.goodsAt(wh).some(q => q.g === 'fuel'), G.lotTypes(lot).includes('gas'), G.whProds().some(q => q.good === 'fuel')];
        out.satilik = W.buildings.filter(b => b.type === 'gas' && G.bizForSale(b)).length; const q = W.pumps.find(q => W.buildings.find(b => G.bKey(b) === q.k).type === 'gas'), b = W.buildings.find(b => G.bKey(b) === q.k); G.player.money = 5000; out.al = G.buyBiz(b, 560); const z = G.bizOf(b);
        const [x, yy, a] = BZ.kiyi(q), w = BZ.car(x, yy, a), P = G.player; z.g.fuel = 2; w.fuel = 0; P.money = 7; out.ad = G.findInteraction().actions[0].n; G.findInteraction().actions[0].fn(); for (let i = 0; i < 150; i++) G.fuelTick(1 / 30); out.doldu = [w.fuel, P.money, +z.g.fuel.toFixed(2)];
        z.g.fuel = 0; w.fuel = 0.2; G.findInteraction().actions[0].fn(); out.bos = [!G._fill, w.fuel]; for (let h = 0; h < 48; h++) G.bizHour && G.bizHour(z, h % 24);
        // arsaya kurulan istasyonun kendi pompaları
        const n = W.pumps.length; P.money = 9000; G.buyLot(lot); const ok = G.startBuild(lot, 'gas', 'std'), zz = G.biz.find(k => k.lot === lot.id); zz.ready = G.day; G.bizBuildTick(); G.fuelSync(false); out.kur = ok && !zz.site && W.pumps.length > n && W.pumps.some(k => G.fuelMine(k) === zz); return out;
      });
      t.eq([r.once, r.sonra], [[false, false, false], [true, true, true]], 'mal ve arsa'); t.ok(r.satilik >= 1 && r.al, 'satılık istasyon', r); t.ok(r.ad === 'Depoyu Doldur' && r.doldu[0] === 1 && r.doldu[1] === 7 && Math.abs(r.doldu[2] - 1.84) < 0.011, 'kendi pompandan', r); t.eq(r.bos, [true, 0.2], 'depo boşsa dolmaz'); t.ok(r.kur, 'arsaya kurulan istasyonun kendi pompası', r);
    });

    await t.step('kayıt ve yükleme: benzin ve pompalar kalır; yakıttan önceki kayıtta araba dolu, istasyonlar yetişir', async () => {
      const r = await p.evaluate(async () => {
        const H = () => { let h = 7; const W = G.world; for (const A of [W.tile, W.obj, W.solid]) for (let i = 0; i < A.length; i++) h = Math.imul(h ^ A[i], 16777619); return h >>> 0; }, out = {};
        BZ.to(1928); G.myCar.fuel = 0.37; G.saveGame(); await G.loadGame(G.slot, 'manual'); const s = TH.openSpot(300 * TS, 300 * TS); TH.goto(s[0], s[1]); const a = H(), n = G.world.pumps.length; out.f = G.myCar.fuel; G.saveGame(); await G.loadGame(G.slot, 'manual'); out.ayni = a === H() && n === G.world.pumps.length;
        const sb = G.saveBiz; G.saveBiz = function () { const d = sb.call(this); delete d.car.fuel; return d; }; G.dev.ops = G.dev.ops.filter(o => o[0] !== 'g' && !(o[0] === 'b' && o[2] === 'gas')); G.saveGame(); G.saveBiz = sb; await G.loadGame(G.slot, 'manual'); out.eski = [G.fuelOf(G.myCar), G.world.towns.filter(q => G.world.pumps.some(k => k.t === q)).length >= G.world.towns.length - 1]; return out;
      });
      t.eq(r, { f: 0.37, ayni: true, eski: [1, true] }, 'kayıt'); t.eq(errs, [], 'sayfa hatası yok');
    });
  },
};
