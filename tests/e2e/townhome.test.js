'use strict';
/* Kasabada ev (js/townhome.js): satın alınan arsaya ev kurma (tapu ve kazık istemez, arsaya sığar), nadiren çıkan satılık
   evler (tabela, tapu dairesi, satın alma, eşyası ve sakinleri), ev sayısının nüfusa uyması, kayıt ve yükleme */
module.exports = {
  name: 'Kasabada ev',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; });

    await t.step('ev sayısı nüfusa uygun: her kasabada yeterince ev, kapıları yola açılır; yeniden doldurulmaz', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, o = { rows: [], bad: [] };
        for (const t of W.towns) {
          const hs = t.buildings.filter(b => b.type === 'house'), pop = G.devPop(t); o.rows.push([t.id, pop, hs.length, G.dev.hs[t.id]]);
          for (const b of hs) if (b.dkey !== undefined) { const i = (b.y + b.h + 1) * WW + (b.doorI % WW); if (W.solid[i] || W.buildings[b.id] !== b) o.bad.push(b.id); }
        }
        const n0 = W.buildings.length; o.again = G.housingFill(); o.same = W.buildings.length === n0;
        // yeni evlerde oturan var
        const h = W.towns.find(t => t.id === 'harlow'), res = G.residents(h); o.live = h.buildings.filter(b => b.dkey !== undefined && b.type === 'house' && res.some(q => q.home === b)).length; o.built = G.dev.hs.harlow;
        return o;
      });
      console.log('      ' + r.rows.map(q => q.join(' ')).join(' · '));
      t.ok(r.rows.every(q => q[0] === 'stclement' ? q[2] >= 3 : q[2] >= q[1] / 10), 'on kişiye en az bir ev (ızgara planlı şehirde boş arsa yok: konak, otel ve daireler)', r.rows); t.ok(r.rows.reduce((s, q) => s + q[3], 0) >= 12, 'yeni evler', r.rows);
      t.eq(r.bad, [], 'kapılar açık'); t.eq([r.again, r.same], [0, true], 'ikinci kez dolmaz'); t.ok(r.built === 0 || r.live > 0, 'yeni evlerde sakin var', r);
    });

    await t.step('arsaya ev: menüde İşletme Kur ve Ev Kur; tapu ve kazık istemez, arsaya sığar, biter, içeri girilir', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, lot = W.lots.find(l => l.town === 'harlow' && l.w === 10) || W.lots.find(l => l.town === 'harlow'), o = { size: [lot.w, lot.h] };
        window.LOT = lot; P.money = 2000; TH.goto((lot.x + 5) * 16, (lot.y + lot.h + 1) * 16); TH.clearNpcs();
        o.early = G.lotHomeStart(lot, 'hs_cabin'); G.buyLot(lot);
        UI.showLot(lot); TH.clickItem(/İnşaata Başla/); o.pick = TH.menuLabels(); TH.clickItem(/^Ev Kur/); o.types = TH.menuLabels(); UI.closeAll();
        o.items = [P.has('stakes'), P.has('land_deed')]; const m0 = P.money;
        o.ok = G.lotHomeStart(lot, 'hs_house', 'std'); const h = window.LH = G.homes[G.homes.length - 1]; o.paid = m0 - P.money > 50; o.legal = h.legal; o.free = G.lotFree(lot); o.biz = G.lotHomeStart(lot, 'hs_cabin');
        const R = G.homeRect(h); o.in = R.x >= lot.x && R.x + R.w <= lot.x + lot.w && R.y >= lot.y && R.y + R.h <= lot.y + lot.h;
        for (let k = 0; k < 14; k++) G.advanceClock(1440); UI.closeAll();
        const b = window.LB = G.homeBuilding(h); o.done = h.done && !!b; o.door = b && G.doorOpen(b); o.front = b && !W.solid[(b.y + b.h) * WW + (b.doorI % WW)]; o.sign = h.sign >= 0 && W.obj[h.sign] === O.SIGN; o.sealed = h.sealed || h.notice;
        o.why = G.heFitWhy(Object.assign({}, h.ext, { w: 12 }), h); UI.openHome(h); o.menu = TH.menuLabels(); UI.closeAll(); o.addon = G.homeAddon(h, 'well'); TH.inside(b); return o;
      });
      t.ok(!r.early, 'alınmamış arsaya kurulmaz'); t.ok(r.pick.some(l => /^İşletme Kur/.test(l)) && r.pick.some(l => /^Ev Kur/.test(l)), 'iki seçenek', r.pick);
      t.ok(r.types.includes('Kütük Kulübe') && r.types.includes('Kendi Tasarımın'), 'ev türleri ve kendi tasarımın', r.types);
      t.ok(r.ok && r.paid && r.legal && r.in, 'inşaat arsanın içinde başlar, yasaldır', r); t.eq(r.items, [false, false], 'kazık ve arazi tapusu gerekmez'); t.eq([r.free, r.biz], [false, false], 'arsa dolu');
      t.ok(r.done && r.door && r.front && r.sign && !r.sealed, 'biter, kapısı açılır, tabelası vardır', r);
      t.ok(/izin verir/.test(r.why), 'arsadan büyük olamaz', r.why); t.ok(!r.menu.some(l => /Ahır|Kuyu|Bostan/.test(l)) && !r.addon, 'kasabada ek yapı yok', r.menu);
      await p.waitForFunction(() => G.insideB === LB, null, { timeout: 10000 });
      const e = await p.evaluate(() => { const ok = G.homeEditStart(LH); G.homeEditEnd(true); return ok; }); t.ok(e, 'içi döşenir');
    });

    await t.step('satılık ev: tabela dikilir, tapu dairesinde listelenir; alınca eşyalı evin olur, sakinleri taşınır', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, o = {}, t = W.towns.find(q => q.id === 'harlow'), b = t.buildings.find(q => G.hsaleOk(q));
        TH.goto(b.door.x, b.door.y + 26); TH.clearNpcs(); G.law.level = 0; P.money = 1000;
        const e = G.hsaleAdd(b, t); o.p = e.p; o.sign = e.i >= 0 && W.obj[e.i] === O.LOTSIGN; o.twice = G.hsaleOk(b);
        TH.goto(b.door.x, b.door.y + 6); o.door = TH.actions(); UI.openLand(); o.land = TH.menuLabels(); UI.closeAll();
        const res0 = G.residents(t).filter(q => q.home === b).length;
        UI.openHouseSale(e); TH.clickItem(/Evi Satın Al/); UI.closeAll();
        const h = window.BH = G.homes[G.homes.length - 1]; window.BB = b; o.home = b.home === h.id && h.type === 'house'; o.paid = 1000 - P.money === e.p; o.list = G.hsale.list.filter(q => q.k === e.k).length;
        o.plan = ['B', 'H', 'S'].map(k => h.plan.m.some(l => l.includes(k))); o.bed = [...Array(b.w * b.h).keys()].some(k => W.obj[(b.y + ((k / b.w) | 0)) * WW + b.x + k % b.w] === O.BED);
        o.open = G.doorOpen(b); o.res = [res0, G.residents(t).filter(q => q.home === b).length]; o.sg = h.sign >= 0 && W.obj[h.sign] === O.SIGN; o.ext = G.homeExtStart(h);
        TH.inside(b); return o;
      });
      t.ok(r.p >= 80 && r.p <= 500, 'fiyat', r.p); t.ok(r.sign && !r.twice, 'tabela', r); t.ok(r.door.some(a => /İlanı Oku/.test(a)), 'kapıda ilan', r.door); t.ok(r.land.some(l => /Kasabada Ev/.test(l)), 'tapu dairesinde', r.land);
      t.ok(r.home && r.paid && r.list === 0, 'satın alındı', r); t.eq([r.plan, r.bed], [[true, true, true], true], 'yatak, sandık, ocak'); t.ok(r.open && r.sg && !r.ext, 'kapısı sana açık, dışı kasabanın', r); t.eq(r.res[1], 0, 'eski sakinleri taşındı');
      await p.waitForFunction(() => G.insideB === BB, null, { timeout: 10000 });
      const q = await p.evaluate(() => { const ok = G.homeEditStart(BH); const blk = G.heBlocked(BH.plan, BB); G.homeEditEnd(true); return { ok, blk }; }); t.eq([q.ok, q.blk], [true, ''], 'döşenir, eşyalara ulaşılır');
    });

    await t.step('ilanlar nadirdir, süresi dolunca kalkar', async () => {
      const r = await p.evaluate(() => {
        let n = 0, seen = new Set(), mx = 0; const d0 = G.day;
        for (let k = 0; k < 120; k++) { G.clock += 1440; G.hsaleDaily(); for (const e of G.hsale.list) seen.add(e.k + '@' + e.until); mx = Math.max(mx, G.hsale.list.length); }
        n = seen.size; const e = G.hsale.list[0], i = e && e.i; if (e) { e.until = G.day - 1; G.hsale.next = G.day + 99; G.hsaleDaily(); }
        return { n, mx, gone: !e || !G.hsale.list.includes(e), sign: !e || i < 0 || G.world.obj[i] !== O.LOTSIGN };
      });
      t.ok(r.n >= 3 && r.n <= 11 && r.mx <= 3, 'dört ayda üç-on ilan', r); t.ok(r.gone && r.sign, 'süresi dolan ilan ve tabelası kalkar', r);
    });

    await t.step('kayıt ve yükleme: arsadaki ev, alınan ev, ilan ve yeni evler yerinde; konuttan önceki kayıtta evler bir kez eklenir', async () => {
      const r = await p.evaluate(async () => {
        const t = G.world.towns.find(q => q.id === 'dustcreek'), hb = t.buildings.find(q => G.hsaleOk(q)); if (hb && !G.hsale.list.length) G.hsaleAdd(hb, t);
        const snap = () => { const a = LHid => { const h = G.homes.find(q => q.id === LHid), b = h && G.homeBuilding(h); return b ? [b.x, b.y, b.w, b.h, h.lot || String(h.bk), h.plan ? h.plan.m.join('/') : ''] : null; }; return JSON.stringify([a(ID1), a(ID2), G.world.buildings.length, G.hsale.list.map(e => [e.k, e.p, e.until]), G.dev.hs]); };
        window.ID1 = LH.id; window.ID2 = BH.id; const s0 = snap(); G.saveGame(true); const key = slotKey(G.slot, 'auto'), raw = Platform.get(key);
        await G.loadGame(G.slot, 'auto'); const s1 = snap(), b = G.homeBuilding(G.homes.find(h => h.id === ID2)), o = { s0, s1, open: G.doorOpen(b), sale: G.hsale.list.every(e => e.i < 0 || G.world.obj[e.i] === O.LOTSIGN) };
        // bu özellikten önceki kayıt: hs yok
        const d = JSON.parse(raw); delete d.dev.hs; d.dev.ops = d.dev.ops.filter(q => q[0] !== 'b'); d.homes.list = []; d.hsale = undefined; Platform.set(key, JSON.stringify(d));
        await G.loadGame(G.slot, 'auto'); o.fill = Object.values(G.dev.hs || {}).reduce((a, q) => a + q, 0); o.err = G.lastLoadErr; return o;
      });
      t.eq(r.s1, r.s0, 'aynı evler, aynı yerde'); t.ok(r.open && r.sale, 'kapı ve tabela', r); t.ok(r.fill >= 12, 'eski kayda da evler eklenir', r.fill);
    });
  },
};
